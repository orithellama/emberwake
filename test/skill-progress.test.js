import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {practice,progress,xpCap} from '../public/professions.js'

test('completed harvests and workshop practice share the same unlock and level progress',()=>{
  const game=new Game(newGame(10)),s=game.s
  const tree=game.zone.objects.find(o=>o.kind==='tree')
  const read=()=>progress(s,'woodcutting')
  for(let i=0;i<tree.hardness;i++){
    assert.equal(read().xp,0)
    game.cd=0
    game.gather(tree)
  }
  game.gather(tree)
  assert.ok(game.fx.some(f=>f.text==='+8 Woodcutting XP'))
  assert.equal(read().toNext,16)
  assert.equal(read().fraction,1/3)
  assert.equal(read().work,0)
  const first=read()
  assert.equal(practice(game,'woodcutting',false),'')
  assert.equal(read().level,2)
  assert.equal(read().xp,8+first.lesson)
  assert.equal(read().fraction,8/72)
  assert.equal(s.bag.coin,21)
  assert.equal(s.minutes,540)
  const recipe=read()
  assert.equal(practice(game,'woodcutting',true),'')
  assert.equal(s.workshop.planks,3)
  assert.equal(s.minutes,540+recipe.minutes)
  assert.equal(s.skill.wood,recipe.xp+recipe.work)
  assert.equal(read().toNext,96-s.skill.wood)
  const restored=new Game(structuredClone(s))
  assert.deepEqual(progress(restored.s,'woodcutting'),read())
})

test('failed actions grant no XP, spend no time and report only missing ingredients',()=>{
  const game=new Game(newGame(10)),s=game.s
  s.bag.coin=0
  const locked=structuredClone(s)
  assert.match(practice(game,'engineering',false),/3 crowns/)
  assert.match(practice(game,'engineering',true),/level 2/)
  assert.deepEqual(s,locked)
  game.train('engineering',24)
  game.train('tailoring',24)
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
  assert.equal(read().lesson,1)
  assert.equal(read().work,1)
  assert.equal(practice(game,'mining',false),'')
  assert.equal(read().fraction,1)
  assert.equal(read().toNext,0)
  assert.equal(read().work,0)
  const before=structuredClone(s)
  assert.match(practice(game,'mining',false),/Mastered/)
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
  s.mastery.gun=21
  game.attack()
  assert.equal(s.mastery.gun,21)
  foe.x=86
  foe.hp=1
  s.professions.hunting=14
  game.cd=0
  const damage=game.damage('sword',true)
  game.attack(foe)
  assert.equal(s.mastery.gun,21)
  for(let n=0;n<10;n++)game.tick(1/60)
  assert.deepEqual(s.mastery,{sword:0,gun:24,staff:0})
  assert.equal(game.damage('sword',true),damage+1)
  const restored=new Game(structuredClone(s))
  assert.equal(restored.rank('archery'),2)
  assert.equal(restored.damage('sword',true),damage+1)
  const notices=game.fx.filter(f=>f.training)
  assert.deepEqual(notices.map(f=>f.text),['Archery Lv. 2','Hunting Lv. 2'])
  assert.ok(notices[0].y+14<=notices[1].y)
})
