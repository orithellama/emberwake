import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {hatchTrophy,tickCompanions} from '../public/companions.js'
import {fieldAction} from '../public/field-jobs.js'
import {contracts,disciplines,patterns,pets,stories,studyRanks} from '../public/lodge-data.js'
import {atSite,beginStory,buyUpgrade,claimDiary,diaryComplete,dropWarrant,fieldLedger,
  makePattern,mapSite,patternIssue,redeemWarrant,respond,searchMap,studyChance,takeWarrant} from '../public/lodge.js'
import {adjustStack} from '../public/pack.js'
import {amount,points,trades,train} from '../public/professions.js'
import {skillThreshold,xpCap} from '../public/progression.js'
import {skillUnlocks} from '../public/skill-unlocks.js'

const fresh=()=>new Game(newGame(413))
const reload=g=>new Game(structuredClone(g.s))
const site=(g,k,inside='')=>g.jump(...(k==='harbor'?[0,0]:g.goals[k]),0,0,inside)
const kill=(g,o={})=>fieldAction(g,'defeat',o)

test('warrants check hunting skill and planet, reject repeat rewards and ignore cattle and projections',()=>{
  let g=fresh()
  assert.equal(takeWarrant(g,'court'),false)
  assert.ok(takeWarrant(g,'patrol'))
  assert.equal(takeWarrant(g,'patrol'),false)
  for(const o of [{gone:true},{retinue:true},{kind:'cow'},{boss:true}])kill(g,o)
  g.s.frontier=0
  kill(g)
  delete g.s.frontier
  assert.equal(g.s.ledger.warrant.kills,0)
  kill(g)
  assert.equal(redeemWarrant(g),false)
  g=reload(g)
  for(let i=0;i<3;i++)kill(g)
  assert.ok(redeemWarrant(g))
  assert.equal(redeemWarrant(g),false)
  assert.equal(g.s.ledger.marks,2)
  assert.equal(g.s.ledger.completed,1)
  assert.ok(takeWarrant(g,'patrol'))
  assert.ok(dropWarrant(g))
  assert.equal(dropWarrant(g),false)
  assert.equal(g.s.ledger.marks,2)
})

test('all nine warrants are completable at exactly the listed level and pay the stated marks',()=>{
  for(const q of contracts){
    const g=fresh(),s=g.s
    s.professions.hunting=skillThreshold(q.level)
    if(q.level>1){
      s.professions.hunting--
      assert.equal(takeWarrant(g,q.id),false)
      s.professions.hunting++
    }
    assert.ok(takeWarrant(g,q.id))
    s.inside={cave:'cave',vault:'dungeon'}[q.id]||''
    const foe={night:{nightborn:true},veteran:{native:{veteran:true}},guardian:{profile:'titan'},
      elite:{elite:{name:'Fleetfoot'}},lair:{native:{lair:true}},court:{boss:true}}[q.id]
    for(let i=0;i<q.count;i++)kill(g,foe)
    assert.ok(redeemWarrant(g),q.name)
    assert.equal(s.ledger.marks,q.marks)
  }
})

test('guardian eggs use the actual defeat hook, guarantee a hatch, save once and provide trail help',()=>{
  let g=fresh()
  site(g,'dungeon','dungeon')
  const enemy=g.zone.objects.find(o=>o.boss)
  assert.ok(enemy)
  g.defeat(enemy)
  g.defeat(enemy)
  assert.equal(g.s.ledger.bossKills,1)
  for(const [i,pet] of pets.entries()){
    g.s.r=i
    assert.equal(hatchTrophy(g,pet.kind),false)
    for(let j=0;j<28;j++)kill(g,{native:{lair:true}})
    assert.ok(hatchTrophy(g,pet.kind))
    assert.equal(hatchTrophy(g,pet.kind),false)
  }
  g.jump(0,0,0,-42,'',0)
  g=reload(g)
  assert.equal(g.s.ledger.bossKills,113)
  assert.equal(g.s.companions.roster.length,4)
  assert.equal(g.s.companions.active,'veilling')
  g.s.adventure.mana=1
  tickCompanions(g,.1)
  assert.equal(g.s.adventure.mana,7)
  tickCompanions(g,.1)
  assert.equal(g.s.adventure.mana,7)
})

test('treasure clues need three distinct safe outdoor locations and award a single seal',()=>{
  let g=fresh()
  for(let n=0;n<60&&!g.s.ledger.map;n++)kill(g)
  assert.ok(g.s.ledger.map)
  assert.equal(searchMap(g),false)
  const visited=new Set()
  for(let i=0;i<3;i++){
    g=reload(g)
    const place=mapSite(g.s.ledger.map)
    visited.add(place)
    site(g,place)
    assert.ok(atSite(g,place))
    g.canRest=()=>false
    assert.equal(searchMap(g),false)
    g.canRest=()=>true
    assert.ok(searchMap(g))
    assert.equal(searchMap(g),false)
  }
  assert.equal(visited.size,3)
  assert.equal(g.s.ledger.marks,5)
  assert.equal(g.s.ledger.maps,1)
  assert.equal(Object.values(g.s.ledger.relics).reduce((a,b)=>a+b),1)
})

test('planet diaries do not leak, and higher gathering skills still give one unit per tree',()=>{
  let g=fresh()
  g.s.skill.wood=xpCap
  const tree=g.zone.objects.find(o=>o.kind==='tree')
  g.s.ledger.marks=25
  assert.ok(buyUpgrade(g,'satchel'))
  assert.equal(buyUpgrade(g,'satchel'),false)
  assert.equal(g.s.ledger.marks,0)
  const stock=()=>Object.values(g.s.bag).reduce((a,b)=>a+b)
  const before=stock()
  for(let i=1;i<tree.hardness;i++){
    g.cd=0
    g.gather(tree)
    assert.equal(g.s.ledger.notes.woodcutting,0)
  }
  g.cd=0;g.gather(tree)
  assert.equal(g.s.ledger.notes.woodcutting,2)
  assert.equal(stock()-before,1)
  for(let i=0;i<5;i++)fieldAction(g,'harvest',{type:'ore'})
  for(let i=0;i<5;i++)kill(g,{boss:i===4})
  site(g,'village')
  site(g,'city')
  assert.equal(claimDiary(g,0),false)
  site(g,'cave','cave')
  g=reload(g)
  assert.ok(diaryComplete(g.s.ledger.diaries[0]))
  assert.ok(claimDiary(g,0))
  assert.equal(claimDiary(g,0),false)
  g.s.skill.ore=skillThreshold(12)
  assert.equal(studyChance(g.s,'mining'),7)
  g.s.frontier=0
  assert.equal(studyChance(g.s,'mining'),8)
  assert.equal(claimDiary(g,4),false)
})

test('lodge stories follow real locations in order, survive reloads and unlock permanent rewards',()=>{
  for(const q of stories){
    let g=fresh()
    if(q.world)assert.equal(beginStory(g,q.id),false)
    g.jump(0,0,0,-42,'',q.world)
    assert.ok(beginStory(g,q.id))
    assert.equal(beginStory(g,q.id),false)
    const recipe=patterns.find(p=>p.story===q.id)
    assert.match(patternIssue(g,recipe),/Finish/)
    for(const [i,task] of q.steps.entries()){
      assert.equal(g.s.ledger.stories[q.id].step,i)
      if(task.kind==='visit')site(g,task.site,['cave','dungeon'].includes(task.site)?task.site:'')
      else if(task.kind==='puzzle'){
        g=reload(g)
        assert.equal(respond(g,q.id,(task.answer+1)%3),false)
        assert.equal(respond(g,q.id,task.answer),true)
      }else for(let j=0;j<task.count;j++){
        if(task.kind==='catch')g.recordCatch(0,8)
        else if(['tree','ore'].includes(task.kind))fieldAction(g,'harvest',{type:task.kind})
        else kill(g,{nightborn:task.kind==='night',boss:task.kind==='guardian'})
      }
    }
    g=reload(g)
    assert.ok(g.s.ledger.stories[q.id].done)
    assert.doesNotMatch(patternIssue(g,recipe),/Finish/)
    assert.equal(g.s.ledger.marks,8)
    assert.equal(beginStory(g,q.id),false)
    if(!q.world){
      const before=points(g.s,'fishing')
      g.recordCatch(0,8)
      assert.equal(points(g.s,'fishing'),before+2)
    }
  }
})

test('the skill guide, supplies and 24 working lodge patterns agree at every unlock',()=>{
  const g=fresh()
  for(const id of Object.keys(disciplines)){
    const guide=skillUnlocks(trades.find(t=>t.id===id),g.s)
    for(const [level,rate] of studyRanks){
      train(g.s,id,skillThreshold(level)-points(g.s,id))
      assert.equal(studyChance(g.s,id),rate)
      assert.ok(guide.some(t=>t.level===level&&t.title.startsWith(disciplines[id][0])))
    }
  }
  assert.equal(new Set(patterns.map(r=>r.id)).size,24)
  for(const r of patterns){
    const t=fresh(),s=t.s
    t.canRest=()=>true
    assert.ok(skillUnlocks(trades.find(k=>k.id===r.skill),s).some(k=>k.title===r.name&&k.level===r.level))
    assert.equal(makePattern(t,r.id),false)
    train(s,r.skill,skillThreshold(r.level))
    if(r.story)s.ledger.stories[r.story]={done:true}
    else s.ledger.notes[r.skill]=r.notes
    for(const [k,n] of Object.entries(r.cost))assert.ok(adjustStack(s,k,n))
    const expected=Object.entries(r.gain).map(([key,n])=>[key,amount(s,key)+n-(r.cost[key]||0)])
    assert.ok(makePattern(t,r.id),r.name)
    for(const [key,n] of expected)assert.equal(amount(s,key),n,r.name)
    if(r.notes)assert.equal(makePattern(t,r.id),false)
  }
})

test('legacy saves add a notebook and corrupted records cannot mint credit or claims',()=>{
  const g=fresh()
  g.s.ledger={diaries:{0:{done:true}},warrant:{id:'unknown',kills:30},stories:{song:{step:500}},
    marks:-4,notes:{mining:Number.NaN},map:{world:-1},scales:{0:-12},bossKills:Infinity}
  const {s}=reload(g)
  assert.equal(s.ledger.warrant,null)
  assert.equal(s.ledger.map,null)
  assert.equal(s.ledger.bossKills,0)
  assert.equal(s.ledger.scales[0],0)
  assert.equal(s.ledger.notes.mining,0)
  assert.equal(claimDiary({s},0),false)
  assert.equal(s.ledger.stories.song,undefined)
  assert.equal(s.ledger.marks,0)
})
