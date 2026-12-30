import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseHTML} from 'linkedom'
import {installPerformanceHud} from '../public/performance-hud.js'

function setup(world,enabled=true){
  const {document}=parseHTML('<div hidden><span class="ping">Ping —</span><span class="fps">— FPS</span></div>')
  const node=document.querySelector('div')
  const meter=installPerformanceHud(node,world,enabled)
  return {node,meter,ping:node.querySelector('.ping'),fps:node.querySelector('.fps')}
}

test('the meter counts game draws and reports the current round trip once per second',()=>{
  let reads=0
  const {node,meter,ping,fps}=setup({get pingMs(){reads++;return 74}})
  assert.equal(node.hidden,false)
  for(let i=0;i<=120;i++)meter.sample(i*1000/120,i%4===0)
  assert.equal(reads,1)
  assert.equal(fps.textContent,'30 FPS')
  assert.equal(ping.textContent,'Ping 74 ms')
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
  assert.equal(ping.textContent,'Ping —')
  meter.show(true)
  meter.sample(3000,true)
  meter.sample(4000,true)
  assert.equal(ping.classList.contains('slow'),true)
  meter.reset()
  assert.equal(ping.textContent,'Ping —')
  online.pingMs=null
  for(let i=0;i<=60;i++)meter.sample(95000+i*1000/60,true)
  assert.equal(fps.textContent,'60 FPS')
  assert.equal(ping.textContent,'Ping —')
  assert.equal(ping.classList.contains('slow'),false)
})

test('a local solo game only shows FPS',()=>{
  const {meter,ping,fps}=setup(null)
  assert.equal(ping.hidden,true)
  for(let i=0;i<=60;i++)meter.sample(i*1000/60,true)
  assert.equal(fps.textContent,'60 FPS')
})
