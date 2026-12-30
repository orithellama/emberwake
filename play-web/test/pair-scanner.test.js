import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {pairTicket,scanPair} from '../public/pair-scanner.js'

const origin='https://game.example',ticket='A_-'+('b3'.repeat(20)),url=origin+'/worlds#pair='+ticket

function globals(t,values){
  for(const [name,value] of Object.entries(values)){
    const saved=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>saved?Object.defineProperty(globalThis,name,saved):delete globalThis[name])
  }
}

test('only exact current-origin pairing URLs yield a ticket',t=>{
  globals(t,{location:{origin}})
  assert.equal(pairTicket(url),ticket)
  for(const bad of [null,42,ticket,' '+url,url+'\n',url+'#',url+'=',url+'x',url.slice(0,-1),
    url.replace('_','+'),url.replace('https','http'),url.replace(origin,origin+'.other'),
    url.replace('/worlds','/../worlds'),url.replace('#','?'),url.replace('#','/#'),url.replace('-','%2D')])
    assert.equal(pairTicket(bad),null)
})

function camera(t,detect){
  const track=Object.assign(new EventTarget(),{stop:t.mock.fn()})
  const stream={getTracks:()=>[track]}
  const video=Object.assign(new EventTarget(),{isConnected:true,readyState:2,videoWidth:640,videoHeight:480,
    srcObject:null,play:t.mock.fn(),pause:t.mock.fn()})
  const controller=new AbortController(),mediaDevices={getUserMedia:async()=>stream}
  class BarcodeDetector{
    static async getSupportedFormats(){return ['qr_code']}
    detect=detect
  }
  globals(t,{location:{origin},navigator:{mediaDevices},document:new EventTarget(),window:new EventTarget(),BarcodeDetector})
  const scan=()=>scanPair(video,controller.signal)
  function released(){
    assert.equal(track.stop.mock.callCount(),1)
    assert.equal(video.srcObject,null)
    for(const [target,event] of [[track,'ended'],[video,'error'],[window,'pagehide'],
      [document,'visibilitychange'],[controller.signal,'abort']])
      assert.equal(getEventListeners(target,event).length,0,event)
  }
  return {scan,released,video,track,stream,controller,mediaDevices}
}

test('the first valid QR in a frame resolves once and releases the camera',async t=>{
  const {scan,video,released}=camera(t,async()=>[{rawValue:'https://other.example/'},{rawValue:url}])
  assert.equal(await scan(),ticket)
  assert.ok(video.playsInline&&video.muted)
  assert.equal(video.pause.mock.callCount(),1)
  released()
})

test('a cancelled request never asks for camera permission',async t=>{
  const {scan,mediaDevices,controller}=camera(t)
  const request=t.mock.method(mediaDevices,'getUserMedia')
  controller.abort()
  await assert.rejects(scan(),{name:'AbortError'})
  assert.equal(request.mock.callCount(),0)
})

test('an unsupported camera gives a readable error',async t=>{
  const {scan,mediaDevices}=camera(t)
  delete mediaDevices.getUserMedia
  await assert.rejects(scan(),/Camera unavailable/)
})

test('a late permission grant after dismissal immediately stops without playing',async t=>{
  const grant=Promise.withResolvers()
  const {scan,mediaDevices,controller,stream,video,released}=camera(t)
  mediaDevices.getUserMedia=()=>grant.promise
  const result=scan()
  controller.abort()
  await assert.rejects(result,{name:'AbortError'})
  grant.resolve(stream)
  await grant.promise
  assert.equal(video.play.mock.callCount(),0)
  released()
})

test('hiding the page cancels an in-flight detector and ignores a late result',async t=>{
  const started=Promise.withResolvers(),pending=Promise.withResolvers()
  const {scan,released}=camera(t,()=>{started.resolve();return pending.promise})
  const result=scan()
  await started.promise
  document.hidden=true
  document.dispatchEvent(new Event('visibilitychange'))
  await assert.rejects(result,{name:'AbortError'})
  pending.resolve([{rawValue:url}])
  await pending.promise
  released()
})

test('closing after an unrelated QR clears the next scan timer',async t=>{
  const {scan,released}=camera(t,async()=>[{rawValue:'https://other.example/'}])
  const queued=Promise.withResolvers(),handle={}
  t.mock.method(globalThis,'setTimeout',()=>{queued.resolve();return handle})
  const clear=t.mock.method(globalThis,'clearTimeout',()=>{})
  const result=scan()
  await queued.promise
  window.dispatchEvent(new Event('pagehide'))
  await assert.rejects(result,{name:'AbortError'})
  assert.ok(clear.mock.calls.some(call=>call.arguments[0]===handle))
  released()
})

test('camera errors are safe for display and release all tracks',async t=>{
  const {scan,video,released}=camera(t)
  video.play=async()=>{throw new Error(url)}
  await assert.rejects(scan(),{message:'Camera unavailable. Check camera access and try again.'})
  released()
})
