import test from 'node:test'
import assert from 'node:assert/strict'
import {campaignHost} from '../online/campaign.js'
import {latencyMonitor} from '../online/metrics.js'
import {socketWindow} from '../public/socket-window.js'

const steps=(seq,count)=>({seq,inputs:Array.from({length:count},()=>['step',0,0,false])})
const releases=(seq,count)=>({seq,inputs:Array.from({length:count},()=>['release'])})
function pilot(wait){
  let now=0
  const clock=()=>now,advance=ms=>{now+=ms}
  const engine=(_, {state})=>({game:{s:state},step(){state.steps++},release(){state.releases++}})
  const host=campaignHost({template:'<html><body></body></html>',engine},
    {xp:0,level:1,steps:0,releases:0},clock,wait??advance)
  // Start the mock clock on a minute boundary so a real clock rollover
  // cannot split one simulated second across two history buckets.
  return {host,clock,advance,metrics:latencyMonitor(clock,{epochMs:0})}
}

test('bunched gameplay waits for elapsed time, including on the first frame after a long pause',async()=>{
  const {host,clock,advance,metrics}=pilot()
  for(let seq=1;seq<=4;seq++)await host.play(steps(seq,3),undefined,undefined,metrics)
  assert.equal(host.state.steps,12)
  assert.ok(clock()>=50&&clock()<=51)
  assert.equal(metrics.report().milliseconds.inputWait.count,1)
  advance(4000)
  const then=clock()
  for(let seq=5;seq<=16;seq++)await host.play(steps(seq,3))
  assert.equal(host.state.steps,48)
  assert.ok(clock()-then>=199&&clock()-then<=201)
  for(let seq=17;seq<=36;seq++)await host.play(steps(seq,30))
  assert.ok(clock()-then>=20199)
  assert.equal(host.state.steps,648)
})

test('a burst of controls retains its own budget and leaves movement credit available',async()=>{
  const {host,clock}=pilot()
  await host.play(releases(1,60))
  await host.play(releases(2,11))
  assert.equal(clock(),200)
  await host.play(steps(3,15))
  assert.equal(clock(),200)
  assert.equal(host.state.releases,71)
  assert.equal(host.state.steps,15)
})

test('invalid, oversized and repeated inputs are rejected without advancing the sequence',async()=>{
  const {host,clock}=pilot()
  await assert.rejects(host.play(steps(1,31)),{status:429})
  await assert.rejects(host.play({seq:1,inputs:[['step',2,0,false]]}),{status:400})
  await assert.rejects(host.play(releases(1,61)),{status:400})
  await host.play(steps(1,3))
  await assert.rejects(host.play(steps(1,3)),{status:409})
  assert.equal(host.state.steps,3)
  assert.equal(clock(),0)
})

test('only a genuine mismatch allows one extra state comparison between scheduled checks',async()=>{
  const {host,metrics,advance}=pilot()
  for(let seq=1;seq<=40;seq++){
    const reply=await host.play({...steps(seq,1),check:123},undefined,undefined,metrics)
    assert.equal('state' in reply,[20,21,40].includes(seq))
  }
  const {simulation,predictionCheck,predictionMismatch}=metrics.report().milliseconds
  assert.equal(simulation.count,40)
  assert.equal(predictionCheck.count,3)
  assert.equal(predictionMismatch.count,3)
  advance(60000)
  const [minute]=metrics.history().minutes
  assert.equal(minute.milliseconds.predictionCheck.count,3)
  assert.equal(minute.milliseconds.predictionMismatch.count,3)
})

test('waiting on one player never delays another or applies inputs after a disconnect',async()=>{
  let resume,connected=true
  const {host,advance}=pilot(ms=>new Promise(resolve=>{resume=()=>{advance(ms);resolve()}}))
  const pending=host.play(steps(1,30),undefined,()=>{if(!connected)throw Error('Closed')})
  const other=pilot()
  await other.host.play(steps(1,3))
  assert.equal(other.host.state.steps,3)
  assert.equal(host.state.steps,0)
  connected=false
  resume()
  await assert.rejects(pending,/Closed/)
  assert.equal(host.state.steps,0)
})

test('a slow socket keeps requests ordered and caps both outstanding and catch-up traffic',()=>{
  let now=0,timer
  const sent=[]
  const window=socketWindow(payload=>sent.push(payload),()=>now,
    (run,ms)=>timer={run,ms},id=>{if(id===timer)timer=undefined})
  const ids=Array.from({length:40},(_,i)=>i+1)
  for(const id of ids)window.enqueue(id,id)
  assert.deepEqual(sent,ids.slice(0,8))
  assert.equal(window.acknowledge(9),false)
  for(let id=1;id<=24;id++)assert.equal(window.acknowledge(id),true)
  assert.equal(window.acknowledge(1),false)
  assert.deepEqual(sent,ids.slice(0,24))
  assert.equal(timer.ms,1000)
  now+=timer.ms
  timer.run()
  assert.deepEqual(sent,ids.slice(0,32))
  window.clear()
  assert.equal(window.acknowledge(25),false)
  window.enqueue(41,'join')
  assert.deepEqual(sent,[...ids.slice(0,32),'join'])
})

test('reconnect cancels scheduled sends and never replays old requests',()=>{
  let timer
  const sent=[]
  const window=socketWindow(payload=>sent.push(payload),()=>0,
    fn=>timer=fn,id=>{if(id===timer)timer=undefined})
  for(let id=1;id<=24;id++){
    window.enqueue(id,id)
    window.acknowledge(id)
  }
  window.enqueue(25,'trade')
  assert.ok(timer)
  window.clear()
  assert.equal(timer,undefined)
  window.enqueue(26,'join')
  assert.equal(sent.length,25)
  assert.equal(sent.at(-1),'join')
})
