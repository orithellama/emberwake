import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,skills} from '../public/game.js'
import {skillRows,unlocks} from '../public/skill-panel.js'
import {trades,train} from '../public/professions.js'
import {skillThreshold,xpCap} from '../public/progression.js'

test('character sheet reads each field, mastery and profession record once',()=>{
  const {s}=new Game(newGame(413))
  train(s,'woodcutting',54)
  train(s,'magic',48)
  train(s,'fishing',19)
  train(s,'astronomy',xpCap)
  s.skill.combat=55
  const rows=skillRows(s)
  assert.deepEqual(new Set(rows.map(t=>t.name)),new Set([...Object.values(skills),...trades.map(t=>t.name)]))
  assert.equal(rows.length,36)
  assert.equal(rows.reduce((sum,t)=>sum+t.xp,0),54+48+19+55+xpCap)
  const byId=id=>rows.find(t=>t.id===id)
  assert.equal(byId('woodcutting').toNext,skillThreshold(3)-54)
  assert.equal(byId('magic').level,2)
  assert.equal(byId('fishing').xp,19)
  assert.equal(byId('astronomy').level,99)
  assert.equal(byId('astronomy').fraction,1)
  assert.equal(byId('combat').xp,55)
})

test('skill milestones reflect weapon ranks, workshop speed, recipes and gathering rewards',()=>{
  const {s}=new Game(newGame(21))
  train(s,'mining',skillThreshold(4))
  const rows=skillRows(s)
  const at=(id,level)=>unlocks(rows.find(t=>t.id===id)).filter(m=>m.level===level).map(m=>m.title).join(' ')
  assert.match(at('magic',7),/Firewave/)
  assert.match(at('archery',6),/crossbow.*bow required/i)
  assert.doesNotMatch(at('archery',6),/Scattergun/)
  assert.match(at('marksmanship',6),/Scattergun/)
  assert.match(at('mining',8),/28 min/)
  assert.match(at('mining',16),/\+3 XP per vein/)
  assert.match(at('construction',10),/Supply chests/)
  assert.match(at('fire',10),/105 min/)
  assert.match(at('cooking',2),/Glow stew/)
  for(const t of rows){
    assert.ok(unlocks(t).every(m=>m.level>=2&&m.level<=99&&m.title&&m.art))
    assert.ok(unlocks(t).some(m=>m.level===2))
  }
})
