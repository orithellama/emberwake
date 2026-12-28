import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {campaign,engineStep,routeLock} from '../public/kingdoms.js'
import {enterPlanet} from '../public/frontier.js'
import {ready} from '../public/airfield.js'

const reload=s=>new Game(JSON.parse(JSON.stringify(s)))
const guardian=g=>g.at(...g.goals.dungeon,'dungeon').objects.find(o=>o.boss)

test('a save without chapters starts beside Moth with its seed, mail and belongings intact',()=>{
  const game=new Game(newGame(413)),{s}=game
  const boss=guardian(game),[i,j]=game.goals.dungeon
  s.changes[boss.id]=1
  s.court.runs['r0:'+i+':'+j+':vault']={wins:2,done:true,throne:0}
  Object.assign(s.progress[0],{letter:true,cave:true,dungeon:true,boss:true})
  s.gear.warp=1
  s.skill.wood=84
  s.bag.coin=219
  s.seen['0:2:3:']=true
  Object.assign(s,{r:3,i:5,j:-2,inside:'cave',ended:true,inOrbit:true,saga:{active:true}})
  delete s.journey
  const home=reload(s),pilot=home.s
  assert.deepEqual([pilot.seed,pilot.r,pilot.i,pilot.j,pilot.inside],[413,0,0,0,''])
  assert.equal(pilot.journey.step,0)
  assert.equal(pilot.saga,undefined)
  assert.equal(pilot.ended,false)
  assert.equal(pilot.inOrbit,undefined)
  assert.equal(pilot.gear.warp,undefined)
  assert.equal(ready(pilot),false)
  assert.ok(routeLock(pilot,1))
  assert.equal(home.target().saga,'road-0')
  assert.deepEqual(pilot.progress[0],{letter:true})
  assert.ok(!guardian(home).gone)
  assert.equal(pilot.court.runs['r0:'+i+':'+j+':vault'],undefined)
  assert.equal(pilot.bag.coin,219)
  assert.equal(pilot.skill.wood,84)
  assert.ok(pilot.seen['0:2:3:'])
})

test('starting the campaign from a survey restores the home seed and stores local discoveries',()=>{
  const {s}=new Game(newGame(947))
  s.journey.step=campaign.length
  s.progress[0].boss=true
  s.gear.warp=1
  s.inOrbit=true
  s.space={kit:{mask:true},planets:{0:{}}}
  assert.ok(enterPlanet(s,{kind:'planet',index:0,name:'Neri Minor'}))
  const away=reload(s).s
  const surfaceSeed=away.seed
  away.fieldRecord.letter=true
  delete away.journey
  const g=reload(away)
  assert.equal(g.s.seed,947)
  assert.equal(g.s.frontier,undefined)
  assert.equal(g.s.campaign,undefined)
  assert.equal(g.s.surfaces[0].seed,surfaceSeed)
  assert.equal(g.s.surfaces[0].fieldRecord.letter,true)
  assert.equal(g.target().saga,'road-0')
  assert.equal(ready(g.s),false)
})

test('a chapter decision pays once and remains the only story record after reloading',()=>{
  let dialog
  const g=new Game(newGame(203),(name,data)=>{if(name==='dialog')dialog=data})
  const child=g.target()
  Object.assign(g.s,{x:child.x,y:child.y})
  g.use(child)
  const choose=dialog.buttons[0][1]
  choose()
  const coins=g.s.bag.coin
  choose()
  assert.equal(g.s.bag.coin,coins)
  g.s.saga={active:true,step:8}
  const restored=reload(g.s)
  assert.equal(restored.s.saga,undefined)
  assert.equal(restored.s.journey.step,1)
  assert.equal(restored.s.journey.choices.child,'hide')
  assert.equal(restored.goal()[0],campaign[1].name)
})

test('a previously cleared vault still requires its guardian and leaves optional mail unread',()=>{
  const s=newGame(31)
  s.journey.step=engineStep-2
  s.progress[0].boss=true
  Object.assign(s.bag,campaign[s.journey.step].cost)
  let dialog
  const g=new Game(s,(name,data)=>{if(name==='dialog')dialog=data})
  const boss=guardian(g)
  s.changes[boss.id]=1
  boss.gone=true
  const engine=g.target()
  Object.assign(s,{x:engine.x,y:engine.y})
  g.use(engine)
  dialog.buttons[0][1]()
  assert.equal(s.journey.step,engineStep-1)
  assert.ok(campaign[s.journey.step].guardian)
  assert.ok(g.p.dungeon)
  assert.ok(!g.p.letter)
  assert.ok(!g.p.boss)
  assert.ok(!guardian(g).gone)
  assert.ok(!guardian(reload(s)).gone)
})
