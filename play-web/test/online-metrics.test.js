import assert from 'node:assert/strict'
import test from 'node:test'
import {latencyMonitor} from '../online/metrics.js'

const minute=60000

test('game history counts the entire minute while the live window stays capped',()=>{
  let now=minute-1
  const stats=latencyMonitor(()=>now,{epochMs:0})
  for(let i=0;i<10000;i++){
    // Both tails come from the first part of the minute, outside the live ring.
    stats.record('play',now-(i<200?194:i<600?78:2))
  }
  for(let i=1;i<=99;i++)stats.record('heartbeat',now-i/10)
  stats.record('queue',now)
  stats.record('api',now-1)
  stats.record('other',now-1)
  assert.deepEqual(stats.report().milliseconds.play,{count:4096,p50:2,p95:2,p99:2})
  assert.deepEqual(stats.history().minutes,[])
  now=minute
  stats.record('play',now-10)
  assert.deepEqual(stats.history(),{
    windowSeconds:3600,intervalSeconds:60,minutes:[{startMs:0,milliseconds:{
      play:{count:10000,p50:2,p95:78,p99:194},
      heartbeat:{count:99,p50:5,p95:9.5,p99:9.9},
      queue:{count:1,p50:0,p95:0,p99:0}
    }}]
  })
  now+=minute
  assert.deepEqual(stats.history().minutes[1],{startMs:minute,milliseconds:{
    play:{count:1,p50:10,p95:10,p99:10}
  }})
})

test('history keeps the last 60 completed UTC minutes and expires idle data',()=>{
  let now=0
  const stats=latencyMonitor(()=>now,{epochMs:minute/2})
  for(let i=0;i<70;i++){
    stats.record('sync',now-i)
    now+=minute
  }
  const {minutes}=stats.history()
  assert.equal(minutes.length,60)
  assert.equal(minutes[0].startMs,10*minute)
  assert.equal(minutes.at(-1).startMs,69*minute)
  now+=60*minute
  assert.deepEqual(stats.history().minutes,[])
  assert.deepEqual(stats.report().milliseconds,{})
})

test('logs completed minutes without polling and flushes a partial minute once at shutdown',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const emitted=[]
  let now=minute-20
  const stats=latencyMonitor(()=>now,{epochMs:0,emit:row=>emitted.push(row)})
  stats.record('loopDelay',now-2)
  stats.record('syncWork',now-1)
  now=minute-.1
  t.mock.timers.tick(20)
  assert.equal(emitted.length,0,'a slightly early timeout must wait for the boundary')
  now=minute
  t.mock.timers.tick(1)
  assert.deepEqual(emitted,[{startMs:0,milliseconds:{
    loopDelay:{count:1,p50:2,p95:2,p99:2},
    syncWork:{count:1,p50:1,p95:1,p99:1}
  }}])
  stats.record('loopDelay',now)
  stats.record('api',now-4)
  now+=minute
  t.mock.timers.tick(minute)
  assert.equal(emitted.length,1,'idle minutes do not generate log lines')
  stats.record('save',now-4)
  stats.close()
  stats.close()
  now+=minute
  t.mock.timers.tick(minute)
  assert.deepEqual(emitted[1],{startMs:2*minute,partial:true,milliseconds:{
    save:{count:1,p50:4,p95:4,p99:4}
  }})
  assert.equal(emitted.length,2)
})
