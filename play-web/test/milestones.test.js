import {engineStep} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {milestoneEntries} from '../public/milestones.js'
import {skillThreshold} from '../public/progression.js'
import {surveys} from '../public/starfields.js'

const lookup=s=>Object.fromEntries(milestoneEntries(s).map(row=>[row.id,row]))
test('milestones read live achievements without granting rewards or modifying the save',()=>{
  const {s}=new Game(newGame(413))
  const before=structuredClone(s),rows=lookup(s)
  assert.equal(Object.keys(rows).length,28)
  assert.ok(Object.values(rows).every(row=>!row.achieved&&row.hint&&row.panel&&row.link))
  assert.deepEqual(s,before)
  Object.assign(s.progress[0],{letter:true,boss:true})
  s.journey.step=engineStep
  s.kills=17
  s.mastery.gun=skillThreshold(20)
  s.skill.fire=skillThreshold(2)
  s.fishing.caught.fill(1,0,8)
  s.fishing.held.fill(0)
  const now=lookup(s)
  assert.ok(now['act-0'].achieved&&now.foes.achieved&&now.fire.achieved&&now.master.achieved&&now.species.achieved)
  assert.equal(now.veteran.count,17)
  assert.equal(now.schools.count,1)
  s.professions.marksmanship=skillThreshold(20)
  s.mastery.staff=skillThreshold(5)
  assert.ok(lookup(s).schools.achieved)
  s.mastery.gun=0
  assert.ok(lookup(s).master.achieved)
  assert.equal(now.drive.panel,'craft')
  assert.equal(now.drive.count,1)
  s.gear.warp=1
  assert.equal(lookup(s).drive.achieved,true)
})

test('planet progress accounts for parked surfaces, without losing the campaign fieldbook',()=>{
  const {s}=new Game(newGame(413))
  s.frontier=0
  s.campaign={seen:{home:true},discoveries:{one:{kind:'sanctuary'}}}
  s.surfaces={4:{seen:{a:true,b:true}}}
  s.discoveries={}
  s.space={planets:surveys.map((_,id)=>({survey:id===1?7:3}))}
  const rows=lookup(s)
  assert.equal(rows.areas.count,4)
  assert.equal(rows.stamps.count,1)
  assert.equal(rows.survey.achieved,true)
  assert.equal(rows.atlas.count,1)
  assert.equal(rows.atlas.panel,'survey')
  assert.equal(rows.atlas.goal,surveys.length)
  assert.equal(rows['act-0'].achieved,false)
})
