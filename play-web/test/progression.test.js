import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,nextXP,skillLevel} from '../public/game.js'
import {progress} from '../public/professions.js'
import {skillThreshold,skillProgress,xpCap} from '../public/progression.js'

test('courier levels require 160 XP, then 50 more each time, with surplus carried forward',()=>{
  const g=new Game(newGame(10)),s=g.s
  s.hp=1
  g.xp(159)
  assert.deepEqual([s.level,s.xp,s.hp,nextXP(s)],[1,159,1,160])
  g.xp(1)
  assert.deepEqual([s.level,s.xp,s.hp,nextXP(s)],[2,0,55,210])
  g.xp(210+260+9)
  assert.deepEqual([s.level,s.xp,s.hp,nextXP(s)],[4,9,65,310])
})

test('all skill meters and ranks agree immediately before and after each threshold',()=>{
  assert.deepEqual([1,2,3,4,5,10,99].map(skillThreshold),[0,48,192,432,768,3888,9_999_999])
  for(let level=2;level<=99;level++){
    const xp=skillThreshold(level)
    assert.equal(skillLevel(xp-1),level-1)
    assert.equal(skillProgress(xp-1).toNext,1)
    assert.equal(skillLevel(xp),level)
    assert.equal(skillProgress(xp).fraction,level===99?1:0)
  }
  assert.deepEqual(skillProgress(xpCap+100),{level:99,xp:xpCap,fraction:1,toNext:0})
})

test('legacy saves keep ranks, fractional progress, selected techniques and fishing records across reloads',()=>{
  const old=new Game(newGame(10)).s
  delete old.xpCurve
  Object.assign(old,{level:3,xp:65,style:'staff'})
  Object.assign(old.skill,{wood:8,combat:24,craft:96,fire:33})
  Object.assign(old.mastery,{sword:96,gun:24,staff:1944})
  Object.assign(old.arts,{staff:'heaven',sword:'saber'})
  Object.assign(old.professions,{hunting:60,defense:24*98**2})
  Object.assign(old.fishing,{xp:12,cooking:24,casts:7})
  old.fishing.held[0]=old.fishing.caught[0]=4
  const g=new Game(old),s=g.s
  assert.equal(s.level,3)
  assert.equal(s.xp/nextXP(s),.5)
  assert.equal(progress(s,'woodcutting').fraction,1/3)
  assert.deepEqual([s.skill.combat,s.skill.craft,s.skill.fire],[48,192,66])
  assert.deepEqual(s.mastery,{sword:192,gun:48,staff:3888})
  assert.deepEqual([s.arts.staff,s.arts.sword],['heaven','saber'])
  assert.equal(g.rank('magic'),10)
  assert.equal(g.rank('hunting'),2)
  assert.equal(progress(s,'hunting').fraction,.5)
  assert.equal(progress(s,'defense').xp,xpCap)
  assert.equal(progress(s,'fishing').fraction,.5)
  assert.equal(g.rank('cooking'),2)
  assert.deepEqual([s.fishing.casts,s.fishing.held[0],s.fishing.caught[0]],[7,4,4])

  g.xp(1,'combat')
  g.train('magic',3)
  const reloaded=new Game(JSON.parse(JSON.stringify(s))).s
  for(const key of ['xp','level','skill','mastery','professions','fishing','arts']){
    assert.deepEqual(reloaded[key],s[key],key)
  }
})

test('curve 2 preserves every earned rank, including high-level ranks shared with high scores',async()=>{
  const {currentSkillXP}=await import('../public/progression.js')
  const {skillSummary}=await import('../online/rankings.js')
  for(let n=1;n<=99;n++){
    const base=48*(n-1)**2
    assert.equal(currentSkillXP(base,2),skillThreshold(n))
    if(n<99){
      const half=base+24*(2*n-1)
      assert.equal(skillLevel(currentSkillXP(half,2)),n)
      assert.ok(Math.abs(skillProgress(currentSkillXP(half,2)).fraction-.5)<.001)
    }
  }
  const s=new Game(newGame(413)).s
  Object.assign(s,{xpCurve:2,level:43,xp:112})
  s.mastery.staff=48*79**2+243
  s.skill.wood=48*98**2
  s.professions.marksmanship=48*39**2
  s.fishing.xp=48*68**2
  const summary=skillSummary(s)
  const g=new Game(s)
  assert.deepEqual([s.level,s.xp,g.rank('magic'),g.rank('woodcutting'),g.rank('marksmanship'),g.rank('fishing')],[43,112,80,99,40,69])
  assert.equal(s.skill.wood,xpCap)
  assert.ok(s.mastery.staff>1e6)
  assert.deepEqual(skillSummary(new Game(structuredClone(s)).s),summary)
})
