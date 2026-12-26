import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {nightState,updateNight} from '../public/night.js'
import {W} from '../public/world.js'

function wilderness(){
  const g=new Game(newGame(10))
  g.jump(-4,-4)
  g.s.minutes=1320
  g.zone.objects=[]
  assert.equal(nightState(g).safe,false)
  return g
}
const hunters=g=>g.zone.objects.filter(o=>o.nightborn&&!o.gone)
test('sunset, midnight and dawn follow the simulated clock and respect shelters',()=>{
  const g=wilderness()
  for(const [minutes,opacity,safe] of [[720,0,true],[1080,0,true],[1140,.5,true],[1200,1,false],[1440,1,false],[1740,1,true],[1770,.5,true],[1800,0,true]]){
    g.s.minutes=minutes
    const n=nightState(g)
    assert.equal(n.darkness,opacity)
    assert.equal(n.safe,safe)
  }
  g.s.minutes=20
  for(const site of [[0,0],g.goals.city,g.goals.village,[-4,-4,0,20,'cabin'],[-4,-4,0,0,'moon']]){
    g.jump(...site)
    assert.equal(nightState(g).safe,true)
  }
})
test('light fades with distance and reaches into the neighboring region',()=>{
  const g=wilderness()
  g.zone.objects.push({kind:'fire',x:0,y:0})
  g.s.x=72
  assert.equal(nightState(g).safe,true)
  const before=nightState(g).darkness
  g.s.x=105
  const halfway=nightState(g)
  assert.ok(!halfway.safe&&halfway.darkness>before&&halfway.darkness<1)
  g.s.x=185
  assert.equal(nightState(g).darkness,1)
  g.at(-3,-4).objects.push({kind:'fire',x:16-W/2,y:0})
  g.s.x=W/2-9
  assert.equal(nightState(g).distance,25)
  assert.ok(nightState(g).safe)
})
test('timed hunters cap at three, disappear at dawn or by fire and never enter the save',()=>{
  const g=wilderness()
  updateNight(g,11)
  assert.equal(hunters(g).length,0)
  updateNight(g,1)
  assert.equal(hunters(g).length,1)
  updateNight(g,13)
  assert.equal(hunters(g).length,1)
  updateNight(g,1)
  updateNight(g,14)
  updateNight(g,14)
  assert.equal(hunters(g).length,3)
  const e=hunters(g)[0]
  g.hit(e,e.hp,'sword')
  assert.equal(g.s.changes[e.id],undefined)
  const ordinary={kind:'demon',x:0,y:50}
  g.zone.objects.push(ordinary)
  g.s.bag.wood=2
  g.hot(5)
  assert.equal(hunters(g).length,0)
  assert.ok(g.zone.objects.includes(ordinary))
  assert.equal(g.s.bag.wood,0)
  assert.ok(nightState(new Game(JSON.parse(JSON.stringify(g.s)))).safe)
  g.s.x=151
  updateNight(g,12)
  assert.equal(hunters(g).length,1)
  g.s.minutes=300
  updateNight(g,.1)
  assert.equal(hunters(g).length,0)
})
