import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {talk} from '../public/town.js'
import {portJob,portJobs} from '../public/port-jobs.js'
import {fieldJobs} from '../public/field-jobs.js'
import {planetBounds} from '../public/planet-bounds.js'
import {fish,fishingTick} from '../public/fishing.js'
import {encounterSites} from '../public/encounter-land.js'
import {refreshHunt,huntDelay} from '../public/respawn.js'
import {takeLoot} from '../public/pack.js'

const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
function visit(g,folk){
  const {seed,r,frontier}=g.s
  const city=planetBounds(seed,r,frontier).islands.find(p=>p.folk===folk)
  g.jump(city.i,city.j)
  return g.zone.objects.find(o=>o.kind==='villager'&&o.resident&&!o.sentry)
}
function speak(g,folk){
  const e=visit(g,folk)
  let replies
  g.dialog=(title,body,buttons)=>{replies=buttons}
  talk(g,e)
  replies.find(([label])=>/^(Port job|Collect)/.test(label))[1]()
  return replies[0]
}
function claim(g,folk,coin){
  const [label,finish]=speak(g,folk),before=g.s.bag.coin
  assert.match(label,/^(Give|Collect)/)
  finish()
  finish()
  assert.equal(g.s.bag.coin,before+coin)
  assert.deepEqual(portJob(g,visit(g,folk)),[])
}

test('two loaded rods and four harvested plants earn separate local commissions',()=>{
  let g=new Game(newGame(413))
  assert.deepEqual(portJobs(g),[])
  const [,start]=speak(g,'elf')
  start()
  speak(g,'tidekin')[1]()
  g.jump(0,0,63,58)
  const plants=g.zone.objects.filter(o=>['bush','flower','shroom'].includes(o.kind)&&!o.gone)
  assert.ok(fish(g)&&fish(g))
  fishingTick(g,120)
  g.gather(plants[0])
  g.gather(plants[0])
  start()
  const [garden,shoal]=portJobs(g)
  assert.match(garden.objective,/1\/4/)
  assert.match(shoal.objective,/0\/2/)
  assert.ok(fish(g)&&fish(g))
  for(const plant of plants.slice(1,4))g.gather(plant)
  g=reload(g)
  assert.deepEqual(fieldJobs(g).slice(-2).map(j=>j.status),['Return','Return'])
  g.s.pin={r:g.s.r,quest:shoal.id}
  claim(g,'elf',65)
  assert.equal(g.s.pin.quest,shoal.id)
  claim(g,'tidekin',80)
  assert.equal(g.s.pin,null)
  assert.ok(portJobs(reload(g)).every(j=>j.done))
})

test('shore patrols count the right enemies and require ore in the pack at handoff',()=>{
  const g=new Game(newGame(413))
  speak(g,'goblin')[1]()
  speak(g,'troll')[1]()
  const island=encounterSites(g.s).find(p=>p.kind==='island')
  g.jump(island.i,island.j)
  g.s.bag.ore=0
  for(let n=0;n<3;n++){
    const [crab,hunter]=g.zone.objects.filter(o=>o.native?.shore&&!o.gone)
    if(n<2){
      g.defeat(crab)
      g.defeat(crab)
      assert.equal(portJobs(g)[0].canPay,false)
      assert.ok(takeLoot(g,g.zone.objects.find(o=>!o.gone&&o.item==='ore')))
    }
    if(!n)assert.match(portJobs(g)[1].objective,/0\/3/)
    g.defeat(hunter)
    g.defeat(hunter)
    for(const x of [-220,220]){
      g.s.x=x
      refreshHunt(g,huntDelay)
    }
  }
  assert.ok(portJobs(g).every(j=>j.canPay))
  const [,handoff]=speak(g,'goblin'),before=g.s.bag.coin
  g.gain('ore',-1)
  handoff()
  assert.equal(g.s.bag.coin,before)
  g.gain('ore',1)
  claim(g,'goblin',120)
  assert.equal(g.s.bag.ore,0)
  claim(g,'troll',150)
  assert.ok(portJobs(reload(g)).every(j=>j.done))
})

test('a shared changes table keeps each planet’s town jobs independent',()=>{
  const g=new Game(newGame(413))
  speak(g,'goblin')[1]()
  const [first]=portJobs(g)
  g.s.r=1
  assert.deepEqual(portJobs(g),[])
  speak(g,'goblin')[1]()
  const [second]=portJobs(g)
  assert.notEqual(first.id,second.id)
  assert.match(second.detail,/Coal hermit crab/)
  assert.match(second.steps[1][0],/Furnace basalt/)
  g.s.r=0
  assert.deepEqual(portJobs(g),[first])
})
