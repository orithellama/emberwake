import assert from 'node:assert/strict'
import test from 'node:test'
import {observeBoss,bossReset} from '../online/boss-watch.js'
import {latencyMonitor} from '../online/metrics.js'

test('replay watch detects full heals, object replacement and sudden jumps during a single fight',()=>{
  const spider={id:'spider',profile:{},x:2,y:3,max:400,hp:375}
  const game={zone:{objects:[spider]},s:{hp:52}}
  const before=observeBoss(game)
  spider.hp=320;spider.x=80
  assert.equal(bossReset(game,before,120),false)
  spider.x=324
  assert.ok(bossReset(game,before,120))
  spider.x=8;spider.hp=400
  assert.ok(bossReset(game,before,120))
  assert.equal(observeBoss(game),undefined)
  game.zone.objects=[{...spider}]
  assert.ok(bossReset(game,before,120))
  game.fallen=true
  assert.equal(bossReset(game,before,120),false)
  game.fallen=false
  game.zone={objects:[spider]}
  assert.equal(bossReset(game,before,120),false)
})

test('boss diagnostics are anonymous minute counts in performance history',()=>{
  let t=20
  const m=latencyMonitor(()=>t,{epochMs:0})
  for(const type of ['bossActivity','bossCorrection','bossReset'])m.record(type,18)
  t+=60000
  const {milliseconds:row}=m.history().minutes[0]
  assert.equal(row.bossActivity.count,1)
  assert.equal(row.bossCorrection.count,1)
  assert.equal(row.bossReset.count,1)
  m.close()
})
