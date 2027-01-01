import {campaign} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,returnToOrbit} from '../public/frontier.js'
import {fieldAction,fieldJobs,finishFieldJob} from '../public/field-jobs.js'
import {fish,fishingTick,nearestLine,pinRod,rodWorld,ditchRod} from '../public/fishing.js'
import {fishGuide,shoals,fishingGround} from '../public/fish-species.js'
import {monsters} from '../public/world.js'

const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
function play(i){
  const g=new Game({...newGame(413),journey:{step:campaign.length}}),s=g.s
  s.progress[0].boss=true
  if(i>=0){
    s.gear.warp=1
    s.inOrbit=true
    const run=new Expedition(g)
    s.space.kit.mask=true
    assert.ok(enterPlanet(s,run.bodies.find(o=>o.id==='planet'+i)))
  }else s.r=i+4
  const a=new Game(s)
  if(i===0||i===14)a.jump(0,0,0,196)
  else a.jump(0,0,63,58)
  return a
}
test('all 20 worlds have unique jobs, with local catches and live native enemies',()=>{
  const titles=new Set()
  for(let i=-4;i<16;i++){
    let g=play(i)
    const [fishJob,huntJob]=fieldJobs(g)
    for(const job of [fishJob,huntJob]){
      assert.equal(job.done,false)
      assert.equal(finishFieldJob(g,job.id),false)
      assert.ok(!titles.has(job.title))
      titles.add(job.title)
    }
    assert.equal(g.s.fieldJobs,undefined)
    for(let c=0;c<3;c++)assert.ok(fish(g),'Cast on '+g.w.name)
    fishingTick(g,120)
    g=reload(g)
    for(let c=0;c<3;c++)assert.ok(fish(g))
    assert.ok(fieldJobs(g)[0].steps[0][1])
    const [vx,vy]=g.goals.village
    g.jump(vx,vy)
    const before=g.s.bag.coin
    const total=()=>g.s.fishing.held.reduce((a,b)=>a+b)
    assert.ok(fieldJobs(g)[0].ready)
    assert.ok(finishFieldJob(g,fishJob.id),'Delivery on '+g.w.name)
    assert.ok(total()<=1)
    assert.equal(g.s.bag.coin,before+fishJob.coin)
    g=reload(g)
    assert.ok(fieldJobs(g)[0].done)
    assert.equal(finishFieldJob(g,fishJob.id),false)
    const [x,y]=g.goals.cave
    for(const room of ['cave','deep1','deep2']){
      g.jump(x,y,0,120,room)
      for(const enemy of g.zone.objects.filter(o=>o.native&&monsters.includes(o.kind))){
        g.defeat(enemy)
        g.defeat(enemy)
      }
    }
    assert.ok(fieldJobs(g)[1].steps[0][1],'Native hunt on '+g.w.name)
    assert.equal(finishFieldJob(g,huntJob.id),false)
    g.jump(...g.goals.city)
    assert.ok(finishFieldJob(g,huntJob.id),'Report on '+g.w.name)
    assert.equal(finishFieldJob(reload(g),huntJob.id),false)
  }
  assert.equal(titles.size,40)
})
test('a deployed line cannot be harvested on a different planet sharing the same palette',()=>{
  const g=play(5)
  assert.ok(fish(g))
  fishingTick(g,99)
  assert.ok(nearestLine(g))
  assert.ok(pinRod(g,nearestLine(g)))
  assert.ok(returnToOrbit(g.s))
  g.s.inOrbit=false
  const home=reload(g)
  home.jump(0,0,63,58)
  assert.equal(nearestLine(home),undefined)
  assert.equal(home.s.fishing.xp,0)
  const [remote]=home.s.fishing.lines
  assert.equal(rodWorld(remote),'planet5')
  assert.equal(pinRod(home,remote),false)
  assert.equal(home.s.surfaces[5].pin.fish,remote.cast)
  assert.ok(fish(home))
  assert.ok(fish(home))
  assert.equal(fish(home),false)
  let prompt
  home.dialog=(_,message,choices)=>{prompt=choices}
  assert.ok(ditchRod(home,remote))
  prompt.find(([name])=>name==='Ditch rod')[1]()
  assert.equal(home.s.surfaces[5].pin,null)
  assert.equal(home.s.fishing.lost,1)
  assert.equal(fish(home),false)
  home.s.inOrbit=true
  const run=new Expedition(home)
  assert.ok(enterPlanet(home.s,run.bodies.find(o=>o.id==='planet5')))
  const back=reload(home)
  assert.equal(back.s.fishing.lines.length,2)
  assert.equal(back.s.fishing.lost,1)
  assert.equal(back.s.fishing.track,null)
  assert.equal(fish(back),false)
})
test('each biome has four distinct species, with the habitat stored when the line is cast',()=>{
  assert.equal(fishGuide.length,shoals.length*4)
  assert.equal(new Set(fishGuide.map(([name])=>name)).size,fishGuide.length)
  for(const [i,shoal] of shoals.entries()){
    if(!shoal.key||shoal.key.startsWith('planet'))continue
    const g=play(-4)
    Object.assign(g.zone,{type:shoal.key,biome:shoal.key})
    assert.equal(fishingGround(g.s,g.zone),i)
    assert.ok(fish(g))
    fishingTick(g,120)
    const restored=reload(g)
    assert.ok(fish(restored))
    const id=restored.s.fishing.held.findIndex(Boolean)
    assert.equal(Math.floor(id/4),i)
  }
})
test('field job tracking adds no extra harvest XP and exploration rewards only fresh regions',()=>{
  const g=play(-4)
  const saved={...g.s.professions}
  for(const type of ['flower','bush','ore','shroom'])fieldAction(g,'harvest',{type,aether:type==='ore'})
  assert.deepEqual(g.s.professions,saved)
  fieldAction(g,'defeat',{nightborn:true})
  g.jump(2,1)
  const before=g.s.professions.astronomy
  g.jump(2,1)
  assert.equal(g.s.professions.astronomy,before)
  for(const id of ['enchanting','summoning','astronomy'])assert.ok(g.s.professions[id],id)
})
