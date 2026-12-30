import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,readLayout} from '../public/hud-layout.js'
import {alignHud} from '../public/hud-alignment.js'

test('HUD settings accept only known controls and keep Settings accessible',()=>{
  const saved=readLayout({
    minimap:{x:2,y:-3,size:9,opacity:0,hidden:true,split:true,rows:2},
    nav:{hidden:true,split:true},settings:{hidden:true,size:0},
    quickTray:{rows:2,split:true},slot8:{x:.25,y:.75},editBar:{size:1.3},other:{size:1}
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

const area={w:1000,h:600}
test('snap a banner to a row and balance unequal side panels independently',()=>{
  const row=[{x:20,y:20,w:200,h:100},{x:700,y:20,w:280,h:42}]
  const banner={x:363,y:24,w:200,h:65}
  const {x,y}=alignHud(banner,area,row,6)
  assert.deepEqual(x,{at:360,line:460,gaps:{left:220,right:700,gap:140}})
  assert.equal(y.at,20)
  assert.equal(y.line,20)
  const centered=alignHud({...banner,x:398},area,row,6)
  assert.equal(centered.x.at,400)
  assert.equal(centered.x.line,500)
  assert.equal(centered.y.at,20)
})

test('both axes snap matching edges and centers at different widget sizes',()=>{
  const peers=[{x:100,y:80,w:120,h:160}]
  const check=(x,y,dx,dy)=>{
    const hit=alignHud({x,y,w:40,h:60},area,peers,6)
    assert.equal(hit.x.at,dx)
    assert.equal(hit.y.at,dy)
  }
  check(103,81,100,80)
  check(136,135,140,130)
  check(182,177,180,180)
})

test('a shared top edge wins over a nearly matching center of just one control',()=>{
  const row=[{x:20,y:20,w:200,h:96},{x:700,y:20,w:280,h:42}]
  const hit=alignHud({x:360,y:22,w:200,h:92},area,row,6)
  assert.equal(hit.y.line,20)
  assert.equal(hit.y.at,20)
})

test('the quest below health does not push a top-row banner toward the menu',()=>{
  const peers=[{x:10,y:10,w:159,h:54},{x:600,y:10,w:135,h:91},
    {x:10,y:68,w:172,h:32},{x:187,y:327,w:395,h:53}]
  const {x}=alignHud({x:238,y:11,w:295,h:72},{w:844,h:390},peers,9)
  assert.deepEqual(x.gaps,{left:169,right:600,gap:68})
})

test('align only within reach, respect safe margins and ignore unrelated rows',()=>{
  const distant=[{x:20,y:20,w:200,h:100},{x:700,y:20,w:280,h:42}]
  const box={x:363,y:400,w:200,h:65}
  assert.deepEqual(alignHud(box,area,distant,9),{x:undefined,y:undefined})
  const next={...box,x:92,y:8}
  const peers=[{x:100,y:3,w:75,h:120}]
  assert.equal(alignHud(next,area,peers,6).x,undefined)
  assert.equal(alignHud(next,area,peers,9).x.at,100)
  assert.equal(alignHud(next,area,peers,9).y,undefined)
})

test('balance a vertical column using its nearest visible neighbors',()=>{
  const peers=[{x:24,y:8,w:64,h:40},{x:12,y:55,w:96,h:45},{x:36,y:230,w:72,h:58}]
  const hit=alignHud({x:25,y:137,w:64,h:60},area,peers,6)
  assert.deepEqual(hit.y,{at:135,line:165,gaps:{left:100,right:230,gap:35}})
})
