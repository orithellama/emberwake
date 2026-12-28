import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {questEntries,storyEntries,trackQuest} from '../public/quest-log.js'
import {intro,worlds} from '../public/lore.js'
import {campaign,campaignTitle,engineStep,endings} from '../public/kingdoms.js'
import {contract} from '../public/contracts.js'
import {incident,realm} from '../public/realms.js'
import {zoneKey} from '../public/world.js'

const play=()=>new Game(newGame(413))
const get=(g,id)=>questEntries(g).find(q=>q.id===id)
test('the single main quest follows chapter progress, warp costs and trophies, independent of side letters',()=>{
  const g=play(),before=structuredClone(g.s)
  const main=get(g,'main')
  assert.equal(main.title,campaignTitle)
  assert.equal(main.objective,campaign[0].name)
  assert.deepEqual(main.target,[0,0])
  assert.deepEqual(main.steps[0],[campaign[0].name,false])
  assert.deepEqual(main.steps[1],[null,false])
  assert.deepEqual(g.s,before)
  Object.assign(g.p,{letter:true,cave:true,dungeon:true})
  assert.deepEqual(get(g,'main'),main)
  g.s.journey.step=1
  assert.deepEqual(get(g,'main').target,g.goals.village)
  assert.deepEqual(get(g,'main').steps[0],[campaign[0].name,true])
  g.s.journey.step=engineStep-1
  assert.deepEqual(get(g,'main').target,g.goals.dungeon)
  assert.ok(get(g,'main').rewards.some(([,name])=>name===worlds[0].sigil))
  g.s.journey.step=engineStep
  g.p.boss=true
  const q=get(g,'main')
  assert.match(q.detail,/Heartwood 0\/3/)
  assert.equal(q.craft,true)
  g.s.gear.warp=true
  assert.equal(get(g,'main').objective,g.goal()[0])
  assert.equal(get(g,'main').craft,false)
  g.s.journey.step=campaign.length
  g.s.ended=true
  assert.ok(get(g,'main').steps.every(([,done])=>done))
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
test('realm lore and letters reveal the earned guardian history and the chosen campaign ending',()=>{
  const g=play()
  assert.equal(storyEntries(g)[0].detail,intro)
  for(const [r,w] of worlds.entries()){
    assert.equal(storyEntries(g,true)[r].status,'Sealed')
    assert.ok(!JSON.stringify(storyEntries(g,true)).includes(w.letter.body))
    const guardian=campaign.find(e=>e.guardian&&e.world===r)
    assert.notEqual(storyEntries(g)[r+1].detail,guardian.text)
    Object.assign(g.s.progress[r],{letter:true,boss:true})
    g.s.journey.step=campaign.indexOf(guardian)+1
    assert.equal(storyEntries(g,true)[r].detail,w.letter.body)
    assert.equal(storyEntries(g)[r+1].detail,guardian.text)
  }
  assert.equal(storyEntries(g).at(-1).status,'Locked')
  g.s.journey.step=campaign.length
  g.s.ended=true
  for(const [id,[,ending]] of Object.entries(endings)){
    g.s.journey.ending=id
    assert.ok(storyEntries(g).at(-1).detail.startsWith(ending))
  }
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
