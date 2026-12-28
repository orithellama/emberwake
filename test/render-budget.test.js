import test from 'node:test'
import assert from 'node:assert/strict'
import {SpriteCache,TouchFrames,approachDistance} from '../public/art/budget.js'

test('touch rendering preserves cadence on 60, 90 and 120 Hz displays and wakes immediately',()=>{
  for(const hz of [60,90,120]){
    const frames=new TouchFrames()
    let active=0,idle=0
    for(let i=0;i<hz*8;i++){
      if(frames.draw(1000*i/hz,i<hz)){
        if(i<hz)active++
        if(i>=hz*7)idle++
      }
    }
    assert.equal(active,60)
    assert.equal(idle,30)
    assert.ok(frames.resting)
    assert.ok(frames.draw(7999,true))
    assert.equal(frames.resting,false)
    frames.wake()
    assert.ok(frames.draw(8000,false))
  }
})

test('streaming chooses the approach edge and rejects misses and retreating camera paths',()=>{
  const d=(x,y,dx,dy)=>approachDistance(x,y,x+560,y+440,600,300,dx,dy)
  assert.equal(d(615,0,1,0),15)
  assert.equal(d(-624,0,-1,0),64)
  assert.equal(d(615,390,1,1),90)
  assert.equal(d(615,390,1,0),Infinity)
  assert.equal(d(615,-428,1,1),Infinity)
  assert.equal(d(-624,0,1,0),Infinity)
})

test('sprite cache bounds canvas area and entry count, retaining recent draws',()=>{
  const cache=new SpriteCache(3,32),small={width:2,height:2},large={width:5,height:5}
  cache.set('tree',small).set('rock',small).set('log',small)
  cache.frame++
  assert.equal(cache.get('tree'),small)
  cache.set('chest',small)
  assert.equal(cache.has('rock'),false)
  cache.set('door',large)
  assert.equal(cache.pixels,29)
  assert.equal(cache.get('door'),large)
  cache.set('door',small)
  assert.equal(cache.pixels,8)
  cache.clear()
  assert.equal(cache.pixels,0)
})
