import {campaign} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Expedition, outerSystem, cabinStyle, spacePages, spaceColonies, extent } from '../public/space.js'
import { Game, newGame } from '../public/game.js'

function voyage(seed=413){
  const game=new Game({...newGame(seed),journey:{step:campaign.length}})
  game.s.progress[0].boss=true
  game.s.gear.warp=1
  return new Expedition(game)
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

test('iron, aether and glass asteroids reset on their own flight clocks across reload',()=>{
  for(const [name,minutes] of [['Iron drift',2],['Aether seam',4],['Glass seam',6]]){
    const run=voyage()
    const {id,x,y}=run.bodies.find(o=>o.name===name)
    Object.assign(run.p,{x,y})
    hold(run,1.6,{fire:true})
    const due=run.p.rocks[id]/2
    assert.ok(Math.abs(due-run.p.clock-minutes*60)<.1,name)
    run.p.clock=due-.1
    const saved=reload(run)
    assert.equal(saved.plot(id),false)
    saved.p.clock=due
    assert.ok(saved.plot(id))
  }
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

test('plating changes the saved hull ceiling for field repairs, station service and crew repair',()=>{
  const s=newGame(413)
  s.upgrades={plating:3}
  let run=new Expedition(new Game(s))
  assert.equal(run.p.hull,18)
  run.p.hull=12
  run.s.bag.ore=4
  assert.ok(run.buy('patch','ship'))
  assert.equal(run.p.hull,16)
  run=reload(run)
  assert.equal(run.p.hull,16)
  assert.ok(run.buy('service'))
  assert.equal(run.p.hull,18)
  assert.ok(!run.buy('service'))
  assert.ok(!run.buy('patch','ship'))
  run.p.hull=17
  run.p.crew=1
  hold(run,41)
  assert.equal(run.p.hull,18)
  run.p.hull=999
  assert.equal(reload(run).p.hull,18)
})

test('flight systems accelerate travel, drilling and bounty fire without changing yield or reserve speed',()=>{
  const rig=()=>{
    const s=newGame(413)
    s.upgrades={thrusters:3,cannons:3,drill:3}
    return new Expedition(new Game(s))
  }
  const ordinary=voyage(),fitted=rig()
  for(const run of [ordinary,fitted])hold(run,.3,{x:1})
  assert.ok(fitted.p.x>ordinary.p.x+8)
  for(const run of [ordinary,fitted]){
    run.p.fuel=0
    hold(run,.9,{x:1,boost:true})
    assert.ok(Math.abs(run.speed.x-23)<.01)
  }
  const miner=rig()
  hold(miner,.8,{fire:true})
  assert.equal(miner.p.glass,0)
  hold(miner,.1,{fire:true})
  assert.equal(miner.p.glass,1)
  assert.equal(miner.s.bag.ore,1)
  assert.equal(miner.p.fuel,99)
  const hunter=rig()
  assert.ok(hunter.buy('bounty'))
  fly(hunter,'pirate')
  hunter.tick(1/30,{fire:true})
  assert.equal(hunter.cool,.19/1.45)
  assert.ok(hunter.bolts.some(b=>b.player))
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

test('deep space retains legacy coordinates, surveys, colony and wreck saves while extending the map',()=>{
  const run=voyage()
  assert.deepEqual(run.bodies.filter(b=>b.kind==='planet'&&b.sector===0).map(o=>[o.id,o.x,o.y]),[
    ['planet0',-722,-618],['planet1',857,-641],['planet2',-3,916]
  ])
  assert.equal(run.sectors.length,14)
  assert.equal(run.bodies.filter(o=>o.kind==='realm').length,4)
  assert.equal(run.bodies.filter(o=>o.kind==='planet').length,16)
  assert.equal(run.bodies.filter(o=>o.kind==='wreck').length,6)
  for(const seed of [413,43,77,1,2915]){
    const all=outerSystem(seed)
    assert.equal(new Set(all.map(o=>o.id)).size,all.length)
    assert.ok(all.every(o=>Math.max(Math.abs(o.x),Math.abs(o.y))+o.r<extent))
    assert.ok(all.some(o=>Math.abs(o.x)>20000)&&all.some(o=>Math.abs(o.y)>20000))
    for(const p of all.filter(o=>o.kind==='port'&&o.sector)){
      const sector=all.filter(o=>o.sector===p.sector)
      assert.equal(sector.filter(o=>o.kind==='planet').length,1)
      assert.ok(sector.some(o=>o.kind==='rock'))
      for(const o of sector.filter(o=>o.kind!=='rock')){
        assert.ok(all.every(z=>z===o||Math.hypot(z.x-o.x,z.y-o.y)>o.r+z.r+72))
      }
    }
  }
  run.s.space={location:'planet1',x:856,y:-600,u:25,v:51,clock:95,yards:[1,2],hulks:[7,3],
    planets:[{survey:7,level:3,last:142},{survey:5},{survey:0}],rocks:{rock0:500}}
  const restored=reload(run)
  assert.equal(restored.area.id,'planet1')
  assert.deepEqual(restored.here,{x:25,y:51})
  assert.equal(restored.survey.survey,5)
  assert.deepEqual(restored.p.planets[0],{survey:7,level:3,last:142})
  assert.deepEqual(restored.p.hulks,[7,3,0,0,0,0])
  assert.deepEqual(restored.p.rocks,{rock0:500})
  assert.deepEqual(restored.p.yards,[1,2])
  assert.equal(spaceColonies(restored.s),1)
  assert.equal(restored.p.visited,1)
  assert.equal(restored.p.reports,0)
})

test('fresh ascents orbit the active campaign world, while chart travel cannot land or unlock it',()=>{
  for(let r=0;r<4;r++){
    const s={...newGame(413),r,space:{location:'wreck0',fuel:94,hull:9,air:11}}
    const run=new Expedition(new Game(s),{ascent:true})
    const start=JSON.stringify([s.r,s.progress,s.gear,s.x,s.y])
    assert.equal(run.nearby,run.home)
    assert.equal(run.nearby.id,'realm'+r)
    assert.equal(run.area,undefined)
    assert.equal(run.p.fuel,94)
    assert.equal(run.p.hull,9)
    fly(run,'realm'+((r+1)%4))
    assert.equal(run.nearby.kind,'realm')
    assert.equal(run.embark(run.nearby),false)
    assert.equal(run.buy('board'),false)
    assert.equal(JSON.stringify([s.r,s.progress,s.gear,s.x,s.y]),start)
    assert.equal(reload(run).nearby.id,run.nearby.id)
    assert.equal(run.orbit(55),false)
    assert.ok(run.orbit(r))
    assert.equal(run.nearby,run.home)
  }
})

test('cruise travels continuously across the frontier, brakes for stations and supports manual cancellation',()=>{
  const run=voyage()
  const target=run.sectors[5],estimate=run.estimate(target)
  assert.ok(estimate>20&&estimate<55)
  run.plot(target.id)
  hold(run,2)
  assert.ok(run.cruising)
  assert.ok(Math.hypot(run.p.x,run.p.y)>1300)
  assert.notEqual(run.nearby,target)
  const halfway=reload(run)
  assert.equal(halfway.p.x,run.p.x)
  assert.equal(halfway.p.y,run.p.y)
  for(let i=0;i<1500&&run.course;i++)run.tick(1/30)
  assert.equal(run.nearby,target)
  assert.equal(run.sector,target)
  assert.ok(!run.cruising)
  assert.ok(Math.abs(100-run.p.fuel-estimate)<=1)
  assert.deepEqual(run.speed,{x:0,y:0})
  assert.ok(run.plot('port'))
  hold(run,2)
  hold(run,.1,{x:1})
  assert.equal(run.course,null)
  assert.equal(run.cruising,false)
  hold(run,2.5,{x:1,boost:true})
  assert.ok(run.cruising&&run.speed.x>1500)
  hold(run,.3)
  assert.ok(!run.cruising&&run.speed.x<20)
  run.p.fuel=0
  hold(run,3,{x:1,boost:true})
  assert.ok(!run.cruising&&run.speed.x<30)
  assert.ok(run.buy('tow','ship'))
  assert.equal(run.nearby.id,'port')
})

test('outpost contracts require a local survey, pay once and keep maintenance free after reloading',()=>{
  let run=voyage()
  const world=run.bodies.find(o=>o.kind==='planet'&&o.sector===12)
  fly(run,'port12')
  assert.equal(run.sector.tier,2)
  assert.ok(!run.buy('report'))
  assert.ok(run.buy('register'))
  assert.ok(!run.buy('register'))
  assert.ok(run.buy('expedition'))
  assert.equal(run.course,world)
  fly(run,world.id)
  assert.ok(run.buy('board'))
  assert.equal(run.planetInfo(world).type,'Night reef')
  for(const id of ['soil','fossil','sky']){
    walk(run,id)
    assert.ok(run.buy('survey'))
  }
  run=reload(run)
  assert.equal(run.area.id,world.id)
  Object.assign(run.s.bag,{ore:12,crystal:4,coin:100})
  walk(run,'colony')
  assert.ok(run.buy('settle0'))
  assert.equal(spaceColonies(run.s),1)
  run.leave()
  fly(run,'port12')
  const before=run.s.bag.coin
  assert.ok(run.buy('report'))
  assert.ok(!run.buy('report'))
  run=reload(run)
  assert.ok(!run.buy('report'))
  assert.ok(run.buy('fuel')&&run.buy('service'))
  assert.equal(run.s.bag.coin,before+58)
  assert.equal(run.p.fuel,100)
  assert.ok(run.buy('bounty'))
  run=reload(run)
  assert.equal(run.pirate.sector,12)
  assert.ok(Math.hypot(run.pirate.x-run.p.x,run.pirate.y-run.p.y)<550)
  fly(run,'pirate')
  hold(run,5,{fire:true})
  assert.equal(run.p.bounties,1)
})
