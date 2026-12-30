import {test} from 'node:test'
import assert from 'node:assert/strict'
import {socketWindow} from '../public/socket-window.js'

test('ping counts socket round trips, excluding the local send queue and unrelated replies',()=>{
  let now=0
  const sent=[]
  const socket=socketWindow(payload=>sent.push(payload),()=>now)
  assert.equal(socket.pingMs,null)
  for(let id=1;id<=8;id++)socket.enqueue(id,'play')
  socket.enqueue(9,'sync')
  assert.equal(socket.acknowledge(9,true),false)
  now=700
  socket.acknowledge(1)
  assert.equal(sent.at(-1),'sync')
  assert.equal(socket.pingMs,null)
  now=748
  assert.equal(socket.acknowledge(9,true),true)
  assert.equal(socket.pingMs,48)
  now=1200
  socket.acknowledge(2)
  assert.equal(socket.acknowledge(9,true),false)
  assert.equal(socket.pingMs,48)
  assert.equal(sent.length,9)
})

test('ping smooths recent samples and forgets stale or disconnected sessions',()=>{
  let now=0
  const socket=socketWindow(()=>{},()=>now)
  function sample(id,ms){
    socket.enqueue(id,'sync')
    now+=ms
    socket.acknowledge(id,true)
  }
  sample(1,40)
  assert.equal(socket.pingMs,40)
  sample(2,100)
  assert.equal(socket.pingMs,61)
  now+=3000
  assert.equal(socket.pingMs,null)
  sample(3,14.4)
  assert.equal(socket.pingMs,14)
  socket.enqueue(4,'sync')
  socket.clear()
  assert.equal(socket.acknowledge(4,true),false)
  assert.equal(socket.pingMs,null)
  sample(5,87)
  assert.equal(socket.pingMs,87)
})
