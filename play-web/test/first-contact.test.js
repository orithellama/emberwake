import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,returnToOrbit,readings,biomes,landingAid} from '../public/frontier.js'
import {answerSignal,contactInfo,settleContact,contactSignal,envoys} from '../public/first-contact.js'
import {fieldAction} from '../public/field-jobs.js'
import {shoals} from '../public/fish-species.js'
import {frontierPacks} from '../public/frontier-ecology.js'
import {surveySpecies} from '../public/wildlife.js'

function pilot(){
  const game=new Game({...newGame(413),journey:{step:campaign.length}})
  game.s.gear.warp=1
  game.s.progress[0].boss=true
  game.s.inOrbit=true
  const run=new Expedition(game)
  run.p.kit.mask=true
  return run
}
const target=(run,i)=>run.bodies.find(o=>o.id==='planet'+i)
function meet(run,index){
  const {s}=run
  assert.ok(enterPlanet(s,target(run,index)))
  const g=new Game(s)
  assert.equal(answerSignal(g,index),false)
  assert.equal(contactInfo(g).reason,'Scan the landing pad first')
  assert.ok(new Expedition(g).buy('survey'))
  assert.ok(answerSignal(g,index))
  assert.equal(answerSignal(g,index),false)
  return g
}
function fulfill(g){
  const i=g.s.frontier
  const actual=contactInfo(g)
  for(const step of actual.steps){
    assert.equal(contactInfo(g).first.kind,step.kind)
    for(let n=0;n<step.need;n++){
      if(step.point)g.jump(...step.point)
      else if(step.kind==='hunt')fieldAction(g,'defeat',{native:n?Object.values(surveySpecies[i])[0]:frontierPacks[i][0]})
      else if(step.kind==='explore')g.jump(24+n,-3)
      else if(step.kind==='fish')g.recordCatch(4*shoals.findIndex(o=>o.key==='planet'+i),20)
      else fieldAction(g,'harvest',{type:step.kind,id:'raw'+(4+i)+step.kind})
    }
  }
  assert.equal(contactInfo(g).first,undefined)
  g.jump(0,0,0,-42)
  assert.ok(settleContact(g,i,'service'))
}

test('all sixteen societies send different calls, request exact local materials, and remember the pact on a later flight',()=>{
  let run=pilot()
  const roles=new Set(),native=new Set(),names=new Set()
  for(const [i,e] of envoys.entries()){
    const g=meet(run,i),s=g.s,c=contactInfo(g)
    roles.add(c.people.species);native.add(c.item.id);names.add(e.title)
    assert.equal(c.item.index,i+4)
    assert.equal(readings(i).length,3)
    assert.equal(biomes[i].findings.length,3)
    s.bag[c.item.base]=999
    assert.equal(settleContact(g,i,'supply'),false)
    s.bag[c.item.id]=c.need
    assert.equal(settleContact(g,(i+1)%16,'supply'),false)
    const coins=s.money['mint'+i]||0
    assert.ok(settleContact(g,i,'supply'))
    assert.equal(s.bag[c.item.id],0)
    assert.equal(s.money['mint'+i],coins+4)
    assert.equal(settleContact(g,i,'supply'),false)
    assert.ok(returnToOrbit(s))
    run=new Expedition(new Game(structuredClone(s)))
    assert.match(contactSignal(run.s,i),/Allied/)
    assert.equal(run.p.planets[i].contact.pact,'supply')
  }
  assert.deepEqual([roles.size,native.size,names.size],[16,16,16])
})

test('work requires ordered action on the right planet and service credits only the first daily landing',()=>{
  for(const i of envoys.keys()){
    const run=pilot(),g=meet(run,i),s=g.s
    assert.equal(settleContact(g,i,'service'),false)
    fieldAction(g,'defeat',{native:frontierPacks[(i+1)%16][0]})
    g.recordCatch(1,20)
    assert.equal(contactInfo(g).first.progress,0)
    fulfill(g)
    assert.equal(contactInfo(g).pact,'service')
    assert.ok(returnToOrbit(s))
    s.space.fuel=22;s.space.engine=44
    assert.ok(enterPlanet(s,target(run,i)))
    assert.equal(s.space.fuel,22)
    assert.ok(returnToOrbit(s))
    s.minutes+=1440
    assert.ok(enterPlanet(s,target(run,i)))
    const bonus=landingAid(i)
    assert.deepEqual([s.space.fuel,s.space.engine],[22+bonus.fuel,44+bonus.engine])
    assert.ok(returnToOrbit(s))
    assert.ok(enterPlanet(s,target(run,i)))
    assert.equal(s.space.fuel,22+bonus.fuel)
  }
})

test('daily work can be interrupted, and later deliveries keep the first agreement',()=>{
  let g=meet(pilot(),15)
  g.jump(...g.goals.cave)
  assert.equal(contactInfo(g).first.kind,'city')
  g=new Game(structuredClone(g.s))
  new Expedition(g)
  assert.equal(contactInfo(g).first.kind,'city')
  g.jump(...g.goals.city)
  assert.equal(settleContact(g,15,'service'),false)
  g.jump(0,0)
  assert.ok(settleContact(g,15,'service'))
  const needs=new Set()
  for(let n=0;n<3;n++){
    g.s.minutes+=1440
    const c=contactInfo(g)
    g.s.bag[c.item.id]=c.need
    needs.add(c.item.id)
    assert.ok(settleContact(g,15,'supply'))
    assert.equal(contactInfo(g).pact,'service')
  }
  assert.equal(needs.size,3)
  assert.equal(contactInfo(g).tier,'Trusted ally')
  assert.equal(g.s.money.mint15,18)
})

test('combat, story gates and the gas mask check still block contact with a scanned world',()=>{
  const g=meet(pilot(),7),c=contactInfo(g)
  g.s.bag[c.item.id]=c.need
  const rest=g.canRest
  g.canRest=()=>false
  assert.equal(settleContact(g,7,'supply'),false)
  g.canRest=rest
  g.s.space.kit.mask=false
  assert.equal(settleContact(g,7,'supply'),false)
  g.s.space.kit.mask=true
  g.s.journey.step=0
  assert.equal(settleContact(g,7,'supply'),false)
  assert.equal(g.s.bag[c.item.id],c.need)
})

test('supply colonies keep the extra export after a reload, once per real production cycle',()=>{
  const g=meet(pilot(),0),c=contactInfo(g)
  g.s.bag[c.item.id]=c.need
  assert.ok(settleContact(g,0,'supply'))
  Object.assign(g.s.space.planets[0],{survey:7,level:1,last:0})
  g.s.space.clock=180
  const run=new Expedition(new Game(structuredClone(g.s)))
  const crates=run.offers().find(o=>o.id==='harvest')
  assert.match(crates.hint,/^2 /)
  assert.ok(run.buy('harvest'))
  assert.equal(run.buy('harvest'),false)
})
