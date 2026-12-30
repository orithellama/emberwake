import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {skyArc} from '../public/hud-readouts.js'
import {parseHTML} from 'linkedom'
import {installPerformanceHud} from '../public/performance-hud.js'

function setup(world,enabled=true){
  const {document}=parseHTML(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'))
  const node=document.querySelector('#performanceHud')
  const details=document.querySelector('#statsDetails')
  const meter=installPerformanceHud(node,world,enabled)
  return {node,meter,ping:details.querySelector('.ping'),fps:details.querySelector('.fps'),timings:details.querySelector('.syncTimings')}
}

test('the meter counts game draws and reports the current round trip once per second',()=>{
  let reads=0
  const {node,meter,ping,fps}=setup({get pingMs(){reads++;return 74}})
  assert.equal(node.hidden,false)
  for(let i=0;i<=120;i++)meter.sample(i*1000/120,i%4===0)
  assert.equal(reads,1)
  assert.equal(fps.textContent,'30 FPS')
  assert.equal(ping.textContent,'74 ms')
  assert.equal(node.querySelector('.ping').textContent,'74')
  assert.equal(node.querySelector('.fps').textContent,'30')
  assert.equal(fps.classList.contains('slow'),false)
  meter.sample(2010,false)
  assert.equal(fps.textContent,'0 FPS')
  assert.equal(fps.classList.contains('slow'),true)
})

test('paused and hidden intervals never dilute FPS or leave stale ping on resume',()=>{
  const online={pingMs:230}
  const {node,meter,ping,fps}=setup(online,false)
  meter.sample(0,true)
  meter.sample(1000,true)
  assert.equal(node.hidden,true)
  assert.equal(ping.textContent,'—')
  meter.show(true)
  meter.sample(3000,true)
  meter.sample(4000,true)
  assert.equal(ping.classList.contains('slow'),true)
  meter.reset()
  assert.equal(ping.textContent,'—')
  online.pingMs=null
  for(let i=0;i<=60;i++)meter.sample(95000+i*1000/60,true)
  assert.equal(fps.textContent,'60 FPS')
  assert.equal(ping.textContent,'—')
  assert.equal(ping.classList.contains('slow'),false)
})

test('expanded sync timings separate the network estimate from server time, which includes the queue',()=>{
  const online={pingMs:125,serverMs:80,queueMs:72,syncMs:205}
  const {node,meter,timings}=setup(online)
  const values=()=>[...timings.querySelectorAll('dd')].map(el=>el.textContent)
  const slow=()=>[...timings.querySelectorAll('dd.slow')].map(el=>el.textContent)
  meter.sample(0,true)
  meter.sample(1000,true)
  assert.equal(timings.hidden,false)
  assert.deepEqual(values(),['125 ms','80 ms','72 ms','205 ms'])
  assert.deepEqual(slow(),['80 ms','72 ms','205 ms'])
  assert.equal(node.querySelector('.ping').textContent,'125')
  Object.assign(online,{pingMs:157,serverMs:.42,queueMs:0,syncMs:158})
  meter.sample(2000,true)
  assert.deepEqual(values(),['157 ms','<1 ms','0 ms','158 ms'])
  assert.deepEqual(slow(),[])
  Object.assign(online,{serverMs:null,queueMs:null})
  meter.sample(3000,true)
  assert.deepEqual(values(),['157 ms','—','—','158 ms'])
  meter.show(false)
  assert.equal(timings.hidden,true)
  assert.deepEqual(values(),['—','—','—','—'])
})

test('a local solo game only shows FPS',()=>{
  const {meter,node,timings,fps}=setup(null)
  assert.equal(node.closest('#worldStats').querySelector('.playerTotal').hidden,true)
  assert.equal(timings.hidden,true)
  meter.show(false)
  assert.equal(node.closest('#worldStats').hidden,true)
  meter.show(true)
  for(let i=0;i<=60;i++)meter.sample(i*1000/60,true)
  assert.equal(fps.textContent,'60 FPS')
})

test('the sun crosses the dial by day and the moon keeps moving through midnight',()=>{
  assert.deepEqual(skyArc(360),{night:false,progress:0})
  assert.deepEqual(skyArc(750),{night:false,progress:.5})
  assert.deepEqual(skyArc(1140),{night:true,progress:0})
  assert.ok(skyArc(1439).progress<skyArc(1440).progress)
  assert.deepEqual(skyArc(1470),{night:true,progress:.5})
  assert.deepEqual(skyArc(360+1440),skyArc(360))
  for(const planet of [9,12,14])assert.deepEqual(skyArc(720,planet),{night:true,progress:.5})
})
