import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {woodBlock} from '../public/harvest-levels.js'
import {harvestStack} from '../public/harvests.js'
import {practice,progress,xpCap} from '../public/professions.js'
import {supply} from '../public/adventure.js'
import {makeGuild} from '../public/guild.js'
import {skillRows} from '../public/skill-panel.js'
import {skillSummary} from '../online/rankings.js'

const trained=rows=>Object.fromEntries(rows.filter(t=>t.xp).map(t=>[t.id,t.xp]))

test('each wild harvest trains just its gathering skill, including guild seams',()=>{
  const g=new Game(newGame(10)),earned={}
  for(const kind of ['tree','log','ore','copper','iron','flower','shroom','bush','cactus']){
    const guildOre=['copper','iron'].includes(kind)?kind:undefined
    const node={kind:guildOre?'ore':kind,guildOre,id:kind,hardness:1,cuts:0,x:12,y:18}
    g.cd=0
    g.gather(node)
    const skill=node.kind==='ore'?'mining':['tree','log'].includes(kind)?'woodcutting':'herbalism'
    earned[skill]=(earned[skill]||0)+(guildOre?12:8)
    assert.deepEqual(trained(skillRows(g.s)),earned,kind)
  }
})

test('processing wood trains the chosen skill and preserves prior ranks across saves and boards',()=>{
  const g=new Game(newGame(10)),s=g.s
  s.skill.wood=48
  s.professions.construction=36
  s.bag.wood=6
  assert.ok(supply(g,'torch'))
  assert.equal(supply(g,'torch'),false)
  assert.equal(progress(s,'fire').xp,6)
  g.craft('fire')
  assert.equal(g.fx.findLast(f=>f.training).text,'+15 Firemaking XP')
  assert.deepEqual(trained(skillRows(s)),{woodcutting:48,fire:21,construction:36})
  assert.ok(makeGuild(g,'frame'))
  assert.equal(g.fx.findLast(f=>f.training).text,'Construction Lv. 2')
  assert.equal(makeGuild(g,'frame'),false)
  assert.equal(s.bag.wood,0)
  const restored=new Game(structuredClone(s))
  const earned={woodcutting:48,fire:21,construction:50}
  assert.deepEqual(trained(skillRows(restored.s)),earned)
  assert.deepEqual(trained(skillSummary(restored.s)),earned)
  restored.train('fire',xpCap)
  restored.xp(15,'fire')
  assert.equal(restored.s.skill.fire,xpCap)
  assert.equal(restored.rank('fire'),99)
  assert.equal(restored.rank('construction'),2)
})

test('completed harvests unlock workshops and repeated recipes cannot train',()=>{
  const game=new Game(newGame(10)),s=game.s
  const tree=game.zone.objects.find(o=>o.kind==='tree'&&!o.gone&&!woodBlock(s,harvestStack(s,o)))
  assert.ok(tree)
  const read=()=>progress(s,'woodcutting')
  for(let i=0;i<tree.hardness;i++){
    assert.equal(read().xp,0)
    game.cd=0
    game.gather(tree)
  }
  game.gather(tree)
  assert.ok(game.fx.some(f=>f.text==='+8 Woodcutting XP'))
  assert.equal(read().toNext,40)
  assert.equal(read().fraction,1/6)
  const before=structuredClone(s)
  assert.match(practice(game,'woodcutting',false),/field/)
  assert.match(practice(game,'woodcutting',true),/level 2/)
  assert.deepEqual(s,before)
  for(let i=0;i<5;i++){
    const log={id:'timber'+i,kind:'tree',hardness:4,cuts:0,x:12,y:18}
    for(let j=0;j<4;j++){
      game.cd=0
      game.gather(log)
    }
  }
  const recipe=read()
  assert.equal(recipe.level,2)
  assert.equal(recipe.xp,48)
  assert.equal(practice(game,'woodcutting',true),'')
  assert.equal(s.workshop.planks,3)
  assert.equal(s.minutes,before.minutes+recipe.minutes)
  assert.equal(s.skill.wood,recipe.xp)
  assert.equal(read().toNext,192-s.skill.wood)
  const restored=new Game(structuredClone(s))
  assert.deepEqual(progress(restored.s,'woodcutting'),read())
})

test('failed actions grant no XP, spend no time and report only missing ingredients',()=>{
  const game=new Game(newGame(10)),s=game.s
  s.bag.coin=0
  const locked=structuredClone(s)
  assert.match(practice(game,'engineering',false),/field/)
  assert.match(practice(game,'engineering',true),/level 2/)
  assert.deepEqual(s,locked)
  game.train('engineering',48)
  game.train('tailoring',48)
  s.workshop.lining=5
  s.bag.ore=1
  const before=structuredClone(s)
  assert.equal(practice(game,'engineering',true),'Gather 1 Heartwood.')
  assert.equal(progress(s,'tailoring').full,true)
  assert.match(practice(game,'tailoring',true),/Fully improved/)
  assert.deepEqual(s,before)
})

test('near mastery the panel shows only earnable XP and mastered workshops still produce',()=>{
  const game=new Game(newGame(10)),s=game.s
  game.train('mining',xpCap-1)
  const read=()=>progress(s,'mining')
  assert.equal(read().toNext,1)
  assert.match(practice(game,'mining',false),/field/)
  game.train('mining',8)
  assert.equal(read().fraction,1)
  assert.equal(read().toNext,0)
  const before=structuredClone(s)
  assert.match(practice(game,'mining',false),/field/)
  assert.deepEqual(s,before)
  s.bag.ore=2
  assert.equal(practice(game,'mining',true),'')
  assert.equal(s.bag.crystal,before.bag.crystal+1)
  assert.equal(s.skill.ore,xpCap)
})

test('bow hits earn ranged mastery only and use its damage bonus without training on misses',()=>{
  const game=new Game(newGame(10)),s=game.s
  s.gear.bow=1
  game.hot(6)
  const foe=game.zone.objects.find(o=>o.kind==='slime')
  game.zone.objects=[foe]
  Object.assign(foe,{x:186,y:-42,hp:200,max:200})
  s.mastery.gun=45
  game.attack()
  assert.equal(s.mastery.gun,45)
  foe.x=86
  foe.hp=1
  s.professions.hunting=38
  game.cd=0
  const damage=game.damage('sword',true)
  game.attack(foe)
  assert.equal(s.mastery.gun,45)
  for(let n=0;n<10;n++)game.tick(1/60)
  assert.deepEqual(s.mastery,{sword:0,gun:48,staff:0})
  assert.equal(game.damage('sword',true),damage+2)
  const restored=new Game(structuredClone(s))
  assert.equal(restored.rank('archery'),2)
  assert.equal(restored.damage('sword',true),damage+2)
  const notices=game.fx.filter(f=>f.training)
  assert.deepEqual(notices.map(f=>f.text),['Archery Lv. 2','Hunting Lv. 2'])
  assert.ok(notices[0].y+14<=notices[1].y)
})
