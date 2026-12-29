import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {fingerprint} from '../public/campaign-input.js'
import {weather} from '../public/climate.js'
import {roam} from '../public/town.js'
import {realm,refreshSite} from '../public/realms.js'

const city=()=>new Game({...newGame(413),i:-3,j:-4,x:-100,y:56,minutes:545})
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const locals=g=>g.zone.objects.filter(e=>e.resident&&!e.gone)
const positions=g=>locals(g).map(({id,x,y,walking,activity})=>({id,x,y,walking,activity}))
function advance(g,n){
  for(let i=0;i<n;i++)g.tick(1/30)
}

test('a busy city keeps moving through repeated online corrections, greetings and shift changes',()=>{
  const live=city()
  let rebuilt=reload(live)
  const start=positions(live)
  assert.ok(start.length>=8)
  const stops=start.map(()=>new Set())
  for(let frame=1;frame<=4200;frame++){
    advance(live,1)
    advance(rebuilt,1)
    if(frame%60)continue
    rebuilt=reload(rebuilt)
    assert.deepEqual(positions(rebuilt),positions(live),'correction on frame '+frame)
    assert.equal(fingerprint(rebuilt.s),fingerprint(live.s))
    locals(rebuilt).forEach((e,i)=>{if(!e.walking)stops[i].add(e.x+','+e.y)})
  }
  assert.ok(stops.every(s=>s.size>=2),'no resident should get stuck greeting an idle player')
})

test('loading a preview is read-only and returning to town resumes the same trip from cache or disk',()=>{
  const g=city()
  g.at(...g.goals.village)
  assert.equal(g.s.townWalks,undefined)
  advance(g,700)
  const before=positions(g)
  g.jump(-3,-3)
  advance(g,151)
  const rebuilt=reload(g)
  for(const game of [g,rebuilt]){
    game.jump(-3,-4,-100,56)
    assert.deepEqual(positions(game),before)
    advance(game,300)
  }
  assert.deepEqual(positions(rebuilt),positions(g))
  assert.deepEqual(rebuilt.s.townWalks,g.s.townWalks)
  const current=positions(g)
  g.jump(0,0)
  assert.ok(!g.zones.has('0:-3:-4:'))
  g.jump(-3,-4,-100,56)
  assert.deepEqual(positions(g),current)
})

test('the extra resident in a prosperous city survives a town report without respawning',()=>{
  const g=city()
  Object.assign(realm(g.s).sites.find(o=>o.i===-3&&o.j===-4),{pop:180,health:100})
  refreshSite(g,g.zone)
  const settler=locals(g).find(o=>o.incident)
  assert.ok(settler)
  advance(g,105)
  const before=positions(g)
  refreshSite(g,g.zone)
  assert.deepEqual(positions(g),before)
  assert.equal(locals(g).find(o=>o.incident),settler)
})

test('a lone worker with no workplace wanders locally with varied stops, routes and pauses',()=>{
  function outing(seed){
    const e={id:'worker',kind:'villager',resident:2,x:0,y:0,homeX:0,homeY:0}
    const s={seed:1,x:250,y:180,i:0,j:0,r:0,minutes:510}
    while(weather(s)!=='clear')s.seed++
    const g={zone:{objects:[e],seed,continent:true},s,time:0,pop(){}}
    const stops=[],waits=new Set()
    let pause=0
    for(let i=0;i<4000;i++){
      const {x,y,walking}=e
      g.time+=.05
      roam(g,e,.05)
      assert.ok(Math.hypot(e.x-x,e.y-y)<=19*.05+1e-8)
      assert.ok(Math.hypot(e.x,e.y)<105)
      if(!e.walking)pause++
      else if(pause){waits.add(pause);pause=0}
      if(walking&&!e.walking)stops.push([e.x,e.y].join(','))
    }
    assert.ok(new Set(stops).size>=6)
    assert.ok(waits.size>=3)
    return stops
  }
  assert.deepEqual(outing(81),outing(81))
  assert.notDeepEqual(outing(81),outing(82))
})
