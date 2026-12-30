import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,readLayout} from '../public/hud-layout.js'

test('HUD settings accept only known controls and keep Settings accessible',()=>{
  const saved=readLayout({
    minimap:{x:2,y:-3,size:9,opacity:0,hidden:true,split:true,rows:2},
    nav:{hidden:true,split:true},settings:{hidden:true,size:0},
    quickTray:{rows:2,split:true},slot8:{x:.25,y:.75},other:{size:1}
  })
  assert.deepEqual(saved,{
    minimap:{x:1,y:0,size:1.6,opacity:.25,hidden:true},
    nav:{split:true},settings:{size:.65},
    quickTray:{rows:2,split:true},slot8:{x:.25,y:.75}
  })
  assert.deepEqual(readLayout(saved),saved)
})

test('bad layout values fall back to the original HUD',()=>{
  for(const value of [null,42,[],{attack:{x:Infinity,y:0,opacity:'0',size:NaN},
    quickTray:{rows:7,split:'yes'},slot1:{x:.25},nav:null}]){
    assert.deepEqual(readLayout(value),{})
  }
})

test('HUD positions preserve the same edge gap as available space changes',()=>{
  const box={x:-30,y:620,w:72,h:60}
  for(const bounds of [{w:736,h:381},{w:1440,h:900}]){
    const end={x:bounds.w-box.w-4,y:bounds.h-box.h-4}
    assert.deepEqual(fit(box,bounds,{x:1,y:1}),end)
    assert.deepEqual(fit(box,bounds,{x:0,y:0}),{x:4,y:4})
    assert.deepEqual(fit(box,bounds,{x:.5,y:.5}),{x:(bounds.w-box.w)/2,y:(bounds.h-box.h)/2})
    assert.deepEqual(fit(box,bounds,{}),{x:4,y:Math.min(box.y,end.y)})
  }
})
