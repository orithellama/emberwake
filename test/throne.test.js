import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {monsters} from '../public/world.js'
import {acts,chapters} from '../public/throne.js'
import {enableSaga,mission,finalLetter} from '../public/saga.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,returnToOrbit} from '../public/frontier.js'

// Use game events as the save boundary. In particular the chapter choices,
// guard deaths and treasury payouts must survive without a later menu save.
function session(seed){
  const v={}
  function capture(type,value){
    if(type==='save')v.save=JSON.stringify(v.g.s)
    if(type==='dialog')v.dialog=value
    if(type==='toast')v.toast=value
    if(type==='panel')v.panel=value
  }
  v.g=new Game(newGame(seed),capture)
  v.reload=()=>v.g=new Game(JSON.parse(v.save),capture)
  v.use=o=>{
    assert.ok(o&&v.g.zone.objects.includes(o),'Expected live interaction target')
    Object.assign(v.g.s,{x:o.x,y:o.y+12})
    v.dialog=null
    v.toast=''
    v.g.use(o)
  }
  v.choose=name=>{
    const action=v.dialog?.buttons?.find(([label])=>label===name)?.[1]
    assert.ok(action,'Missing '+name+' in '+v.dialog?.title)
    action()
    return action
  }
  return v
}
const live=g=>g.zone.objects.filter(o=>!o.gone&&monsters.includes(o.kind))
const marker=g=>g.zone.objects.find(o=>o.saga===mission(g)?.id&&o.saga)
function begin(v){
  const g=v.g
  enableSaga(g,true)
  assert.equal(mission(g),undefined)
  assert.match(g.goal()[0],/Nell/)
  g.jump(...g.goals.village)
  v.use(g.zone.objects.find(o=>o.kind==='letter'&&!o.saga))
  assert.ok(g.p.letter)
  assert.equal(mission(g).entry.choice,'banner')
  return v.reload()
}
function descend(v,m){
  const g=v.g
  const entrance=g.target()
  assert.ok(entrance?.expedition,m.entry.name+' needs an entrance at '+m.pos)
  v.use(entrance)
  v.choose('Descend')
  for(let depth=1;depth<=m.entry.depth;depth++){
    assert.equal(g.zone.depth,depth)
    const object=g.target()
    const final=depth===m.entry.depth
    if(final)assert.equal(object.saga,m.id)
    else assert.ok(object.deeper)
    assert.ok(live(g).length)
    v.use(object)
    assert.equal(g.zone.depth,depth)
    assert.equal(v.dialog,null)
    assert.ok(v.toast,'Clear the room before interacting')
    for(const enemy of live(g))g.defeat(enemy)
    if(!final)v.use(object)
  }
}
function resolve(v,m,branch){
  let g=v.g
  const e=m.entry
  assert.deepEqual(g.goal().slice(0,2),[e.name,m.pos])
  g.jump(...m.pos)
  assert.equal(g.zone.type,e.place,e.name+' landed in '+g.zone.type)
  if(e.depth)descend(v,m)
  if(e.foes){
    const guards=live(g).filter(o=>o.guardPost===m.id)
    assert.deepEqual(guards.map(o=>o.native.id),e.foes)
    assert.equal(g.target(),guards[0])
    v.use(marker(g))
    assert.equal(v.dialog,null)
    assert.match(v.toast,/Defeat/)
    g.defeat(guards[0])
    g=v.reload()
    const remaining=live(g).filter(o=>o.guardPost===m.id)
    assert.equal(remaining.length,e.foes.length-1)
    for(const enemy of remaining)g.defeat(enemy)
  }
  const object=marker(g)
  assert.ok(object)
  assert.equal(g.target(),object)
  if(e.cost){
    for(const id of Object.keys(e.cost))g.s.bag[id]=0
    v.use(object)
    assert.deepEqual(v.dialog.buttons.map(([label])=>label),['Return later'])
    v.choose('Return later')
    for(const [id,n] of Object.entries(e.cost))g.s.bag[id]=n
  }
  v.use(object)
  assert.equal(v.dialog.title,e.name)
  assert.equal(v.dialog.scene.label,acts[g.s.r][0])
  const cash=g.s.bag.coin,aether=g.s.bag.crystal
  let label
  if(e.choice){
    label=e.options.find(([,value])=>value===branch[e.choice])[0]
  }else if(e.riddle){
    v.choose(e.riddle[(e.answer+1)%e.riddle.length])
    assert.equal(v.dialog.scene.phase,'Try again')
    assert.ok(v.dialog.body.includes(e.hint))
    assert.equal(mission(g).step,m.step)
    label=e.riddle[e.answer]
  }else label=e.treasure?'Take treasure':e.cost?'Deliver materials':'Keep letter'
  const action=v.choose(label)
  assert.equal(v.dialog.scene.phase,'Complete')
  assert.equal(g.s.saga.steps[g.s.r],m.step+1)
  if(e.choice)assert.equal(g.s.saga[e.choice],branch[e.choice])
  if(e.seal)assert.equal(g.p[e.seal],true)
  if(e.treasure){
    assert.equal(g.s.bag.coin,cash+e.treasure)
    assert.equal(g.s.bag.crystal,aether+g.s.r+1)
  }
  for(const id of Object.keys(e.cost||{}))assert.equal(g.s.bag[id],0)
  const snapshot=JSON.stringify(g.s)
  action()
  g.use(object)
  assert.equal(JSON.stringify(g.s),snapshot,'Stale claim changed '+e.name)
  const restored=v.reload()
  assert.deepEqual(restored.s.saga,g.s.saga)
  assert.equal(restored.s.bag.coin,g.s.bag.coin)
  assert.equal(restored.s.bag.crystal,g.s.bag.crystal)
  assert.ok(!restored.zone.objects.some(o=>o.saga===m.id||o.guardPost===m.id))
  return restored
}
const routes=[
  {banner:'crown',siege:'lift',press:'free',verdict:'king'},
  {banner:'thorns',siege:'wall',press:'summon',verdict:'commons'}
]
for(const [index,branch] of routes.entries()){
  test('all four acts, alternate routes, floor locks and single payment · '+branch.verdict,()=>{
    const v=session(index?21:413)
    let g=begin(v)
    for(let r=0;r<4;r++){
      assert.equal(g.s.r,r)
      const length=[4,4,5,4][r]
      for(let i=0;i<length;i++){
        const m=mission(g)
        assert.ok(m)
        assert.equal(m.step,i)
        if(!r&&i===1)assert.equal(m.entry.place,index?'elfwood':'rainforest')
        if(r===1&&i===1)assert.equal(m.entry.place,index?'obsidian':'sulfur')
        if(r===3&&i===2)assert.equal(m.entry.foes.length,index?3:2)
        g=resolve(v,m,branch)
      }
      assert.equal(mission(g),undefined)
      if(r===0){
        for(const kind of ['cave','dungeon']){
          assert.equal(g.goal()[2],kind)
          g.jump(...g.goals[kind],0,85,kind)
          v.use(g.zone.objects.find(o=>o.kind==='shrine'))
          v.choose(g.w[kind].options[g.w[kind].answer])
        }
      }
      assert.ok(g.p.cave&&g.p.dungeon&&g.p.letter)
      assert.equal(g.goal()[2],'guardian')
      g.jump(...g.goals.dungeon,0,85,'dungeon')
      g.defeat(g.zone.objects.find(o=>o.boss))
      g=v.reload()
      assert.equal(g.p.boss,true)
      if(r<3){
        g.s.gear.warp=1
        g.s.inOrbit=true
        g.warp(r+1)
        delete g.s.inOrbit
      }
    }
    g.finish()
    assert.equal(g.s.ended,true)
    assert.ok(v.dialog.body.includes(finalLetter(g.s)))
    assert.match(v.dialog.body,index?/ferryman/:/palace/)
    assert.match(v.dialog.body,index?/red flag/:/miners bring/)
    assert.match(v.dialog.body,index?/doorbells/:/school/)
    assert.equal(finalLetter(v.reload().s),finalLetter(g.s))
  })
}

test('paused story, survey landings and stale callbacks cannot advance a mission',()=>{
  const v=session(1214),g=begin(v)
  const m=mission(g)
  g.jump(...m.pos)
  const object=marker(g)
  v.use(object)
  const pick=v.dialog.buttons[0][1]
  enableSaga(g,false)
  assert.equal(mission(g),undefined)
  assert.equal(marker(g),undefined)
  pick()
  assert.equal(g.s.saga.steps[0],0)
  enableSaga(g,true)
  assert.notEqual(marker(g),object)
  pick()
  assert.equal(g.s.saga.steps[0],0,'Older prompt on the same tile must stay closed')
  v.use(marker(g))
  const leave=v.dialog.buttons[0][1]
  g.jump(0,0)
  leave()
  assert.equal(g.s.saga.steps[0],0)
  assert.equal(finalLetter(g.s),'')
  g.s.gear.warp=1
  g.s.inOrbit=true
  const run=new Expedition(g)
  assert.ok(enterPlanet(g.s,run.bodies.find(o=>o.id==='planet5')))
  const away=new Game(structuredClone(g.s))
  assert.equal(mission(away),undefined)
  assert.ok(returnToOrbit(away.s))
  assert.equal(mission(new Game(away.s)).entry.choice,'banner')
})

test('an active chapter blocks a shortcut through the original shrine until story mode is paused',()=>{
  const v=session(31),g=begin(v)
  const goal=g.goal()
  g.jump(...g.goals.cave,0,85,'cave')
  const shrine=g.zone.objects.find(o=>o.kind==='shrine')
  v.use(shrine)
  assert.equal(v.panel,'journal')
  assert.equal(v.dialog,null)
  assert.ok(!g.p.cave)
  enableSaga(g,false)
  v.use(shrine)
  assert.equal(v.dialog.scene.phase,'Seal puzzle')
  assert.equal(g.goal()[2],'cave')
  enableSaga(g,true)
  assert.deepEqual(g.goal(),goal)
  assert.equal(g.s.saga.steps[0],0)
})

test('malformed old choices and step counts cannot jump past a campaign act',()=>{
  const s=newGame(31)
  s.saga={active:true,banner:'other',siege:'broken',steps:[-1,45,'1',NaN]}
  const g=new Game(s)
  assert.deepEqual(g.s.saga,{active:true,steps:[0,0,0,0]})
  assert.deepEqual(chapters(g.s).map(list=>list.length),[4,4,5,4])
})
