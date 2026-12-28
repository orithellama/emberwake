import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {guildIngredients} from '../public/guild-data.js'
import {makeGuild,recipeById,recipeIssue} from '../public/guild.js'
import {skillUnlocks} from '../public/skill-unlocks.js'
import {trades} from '../public/professions.js'
import {questEntries} from '../public/quest-log.js'
import {engineStep} from '../public/kingdoms.js'
import {placeCamp} from '../public/build.js'
import {trainCamper} from './estate-fixtures.js'
import {task,advanceTask} from '../public/delves.js'
import {thrones} from '../public/mythics.js'
import {capacity,stacks} from '../public/pack.js'

const fresh=()=>new Game(newGame(413))

test('guild timber costs, skill preview and payment use the same species, leaving named supplies exact',()=>{
  const game=fresh(),s=game.s
  const smith=trades.find(t=>t.id==='smithing')
  s.bag.ironbark=1
  s.bag.rainvine=1
  s.bag.ore=20
  assert.equal(makeGuild(game,'copper'),false)
  assert.equal(s.bag.ironbark,1)
  s.workshop.copperOre=2
  assert.deepEqual(guildIngredients(s,recipeById.copper),{copperOre:2,ironbark:1})
  assert.match(skillUnlocks(smith,s).find(r=>r.title==='Smelt copper').detail,/2 Copper ore · 1 Ironbark/)
  assert.equal(makeGuild(game,'copper'),true)
  assert.equal(s.bag.ore,20)
  assert.equal(s.bag.ironbark+s.workshop.copperOre,0)
  assert.equal(s.workshop.copperBar,1)
  assert.equal(s.bag.rainvine,1)
  s.workshop.ironOre=2
  assert.ok(makeGuild(game,'iron'))
  assert.equal(s.bag.rainvine,0)
  s.bag.raw1flower=4
  s.workshop.cowhide=1
  assert.equal(makeGuild(game,'tan'),false)
  assert.equal(s.bag.raw1flower,4)
})

test('braces can free a slot by spending mixed timber, and a failed craft never consumes a stack',()=>{
  const game=fresh(),s=game.s
  Object.assign(s.bag,{rainvine:1,frostsap:1})
  assert.match(recipeIssue(game,recipeById.frame),/1 wood \(any type\)/)
  assert.equal(makeGuild(game,'frame'),false)
  assert.equal(s.bag.rainvine+s.bag.frostsap,2)
  s.bag.honeyoak=1
  s.armory.owned=Array.from({length:capacity(s)-stacks(s).length},(_,id)=>({id,count:1}))
  assert.equal(stacks(s).length,capacity(s))
  assert.ok(makeGuild(game,'frame'))
  assert.equal(s.bag.rainvine+s.bag.frostsap+s.bag.honeyoak,0)
  assert.equal(s.workshop.planks,4)
  assert.equal(stacks(s).length,capacity(s)-2)
})

test('wood cannot be counted twice when a field kit also requires Ironbark',()=>{
  const game=fresh(),s=game.s
  Object.assign(s.bag,{ironbark:2,marshwillow:5,ore:3})
  game.craft('kit_forest')
  assert.equal(s.gear.kit_forest,undefined)
  assert.equal(s.bag.ironbark,2)
  s.bag.ironbark++
  assert.deepEqual(guildIngredients(s,{cost:{wood:6,ironbark:2}}),{ironbark:3,marshwillow:5})
  game.craft('kit_forest')
  assert.equal(s.gear.kit_forest,1)
  assert.equal(s.bag.ironbark+s.bag.marshwillow+s.bag.ore,0)
})

test('a quick fire and the two-part build layout can be paid entirely with named woods',()=>{
  const g=fresh()
  Object.assign(g.s.bag,{riverbirch:1,ironbark:1})
  g.craft('fire')
  assert.ok(g.s.respawn)
  assert.equal(g.s.bag.riverbirch+g.s.bag.ironbark,0)
  const camp=new Game(newGame(21)),s=camp.s
  trainCamper(camp)
  Object.assign(s.bag,{honeyoak:5,frostsap:2,flower:2})
  assert.equal(placeCamp(camp,'camp',s.x+40,s.y+48,true),'')
  assert.equal(s.bag.honeyoak+s.bag.frostsap+s.bag.flower,0)
  assert.equal(s.outposts.length,2)
})

test('the warp quest previews the accepted wood and ore and repair consumes them',()=>{
  const game=fresh(),s=game.s
  s.journey.step=engineStep
  game.p.boss=true
  Object.assign(s.bag,{copperbeech:3,raw1ore:2})
  const main=questEntries(game).find(q=>q.id==='main')
  assert.match(main.detail,/Copper beech 3\/3/)
  assert.match(main.detail,/Furnace basalt 2\/2/)
  game.craft('warp')
  assert.equal(s.gear.warp,1)
  assert.equal(s.bag.copperbeech+s.bag.raw1ore,0)
})

test('the Queen of Webs hand-in names Heartwood and keeps it a specific quest requirement',()=>{
  const game=fresh(),s=game.s
  const q=thrones.find(q=>q.name==='Queen of Webs')
  s.court.records[q.id].step=2
  s.bag.ironbark=5
  s.workshop.hide=4
  assert.match(task(game,q).hint,/Heartwood 0\/5/)
  assert.equal(advanceTask(game,q),false)
  s.bag.wood=5
  assert.ok(advanceTask(game,q))
  assert.equal(s.bag.ironbark,5)
  assert.equal(s.bag.wood+s.workshop.hide,0)
})
