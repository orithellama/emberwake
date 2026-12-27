import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {questEntries,storyEntries,trackQuest} from '../public/quest-log.js'
import {intro,ending,worlds} from '../public/lore.js'
import {contract} from '../public/contracts.js'
import {incident,realm} from '../public/realms.js'
import {zoneKey} from '../public/world.js'

const play=()=>new Game(newGame(413))
const get=(g,id)=>questEntries(g).find(q=>q.id===id)
test('quest log reflects real campaign flags, warp costs and trophies without changing progress',()=>{
  const g=play(),before=structuredClone(g.s)
  assert.deepEqual(get(g,'main').target,g.goals.village)
  assert.deepEqual(g.s,before)
  for(const [key,next] of [['letter','cave'],['cave','dungeon'],['dungeon','dungeon']]){
    g.p[key]=true
    const q=get(g,'main')
    assert.deepEqual(q.target,g.goals[next])
    assert.ok(q.steps.some(([name,done])=>done))
    assert.equal(q.objective,g.goal()[0])
  }
  g.p.boss=true
  const q=get(g,'main')
  assert.ok(q.craft)
  assert.match(q.detail,/Heartwood 0\/3/)
  assert.ok(q.steps.every(([,done])=>done))
  assert.ok(q.rewards.some(([,name])=>name===worlds[0].sigil))
  g.s.gear.warp=true
  assert.equal(get(g,'main').objective,g.goal()[0])
  g.s.ended=true
  assert.equal(get(g,'main').target,null)
})
test('village journal uses accepted progress and follows the next errand destination',()=>{
  const g=play()
  const before=get(g,'job')
  assert.equal(before.status,'Available')
  trackQuest(g,before)
  assert.equal(g.p.job,undefined)
  assert.deepEqual([g.s.pin.i,g.s.pin.j],g.goals.village)
  let dialog
  g.dialog=(title,body,buttons)=>{dialog=buttons}
  contract(g)
  dialog[0][1]()
  assert.equal(get(g,'job').status,'In progress')
  assert.match(get(g,'job').steps[1][0],/Glowshrooms 3\/4/)
  Object.assign(g.s.bag,{shroom:4,flower:2})
  assert.match(get(g,'job').status,/Return to Pip/)
  contract(g)
  dialog[0][1]()
  assert.equal(get(g,'job').done,true)
  assert.equal(get(g,'job').target,null)
  g.jump(0,0,0,-42,'',2)
  g.p.job={start:0,done:false}
  for(const next of ['cave','dungeon']){
    const pos=g.goals[next]
    assert.deepEqual(get(g,'job').target,pos)
    g.s.camps[zoneKey(2,...pos,next)]={x:0,y:0}
  }
  assert.deepEqual(get(g,'job').target,g.goals.village)
})
test('royal leads and dispatch markers track the current case and incident season',()=>{
  const g=play()
  const crown=get(g,'crown')
  assert.deepEqual(crown.target,g.goals.city)
  assert.ok(crown.steps.slice(1).every(([name])=>!name))
  g.s.crown.stage=2
  assert.match(get(g,'crown').detail,/Glowshrooms/)
  trackQuest(g,crown)
  assert.equal(g.s.pin.quest,'crown')
  const ev=incident(g.s)
  trackQuest(g,get(g,'dispatch'))
  assert.deepEqual([g.s.pin.dispatch,g.s.pin.season,g.s.pin.i,g.s.pin.j],[true,ev.n,ev.i,ev.j])
  assert.equal(new Game(structuredClone(g.s)).s.pin.title,ev.name)
  realm(g.s).last=ev.n
  assert.equal(get(g,'dispatch').target,null)
})
test('story chapters, letters and the epilogue reveal only earned text',()=>{
  const g=play()
  assert.equal(storyEntries(g)[0].detail,intro)
  for(const [r,w] of worlds.entries()){
    assert.equal(storyEntries(g,true)[r].status,'Sealed')
    assert.ok(!JSON.stringify(storyEntries(g,true)).includes(w.letter.body))
    assert.notEqual(storyEntries(g)[r+1].detail,w.victory)
    Object.assign(g.s.progress[r],{letter:true,boss:true})
    assert.equal(storyEntries(g,true)[r].detail,w.letter.body)
    assert.equal(storyEntries(g)[r+1].detail,w.victory)
  }
  assert.notEqual(storyEntries(g).at(-1).detail,ending)
  g.s.ended=true
  assert.equal(storyEntries(g).at(-1).detail,ending)
})

test('Fieldbook finds all eight unclaimed sites and never grants exploration or reveals unrecovered letter text',async()=>{
  const {fieldEntries}=await import('../public/field-guide.js')
  const g=play(),before=structuredClone(g.s)
  const [summary,...pages]=fieldEntries(g)
  assert.equal(summary.status,'0/8 fragments')
  assert.equal(pages.length,8)
  assert.deepEqual(before,g.s)
  for(const page of pages){
    assert.equal(page.signature,'')
    assert.ok(page.target)
    assert.equal(g.at(...page.target).type,page.site)
    assert.ok(g.at(...page.target).objects.some(o=>o.encounter===page.site))
  }
  const [first]=pages
  const encounter=g.at(...first.target).objects.find(o=>o.encounter===first.site)
  g.s.discoveries={[encounter.id]:{kind:first.site}}
  const restored=fieldEntries(g)
  assert.equal(restored[0].status,'1/8 fragments')
  assert.match(restored[1].signature,/Dear little bird/)
  assert.notDeepEqual(restored[1].target,first.target)
  trackQuest(g,restored[1])
  assert.equal(g.s.pin.quest,'field-caravan')
})
