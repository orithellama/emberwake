import test from 'node:test'
import assert from 'node:assert/strict'
import {inputPacer,syncDelay} from '../public/game-traffic.js'
import {appendMotion,applyRoster} from '../public/peer-wire.js'
import {socketWindow} from '../public/socket-window.js'

test('polling accounts for elapsed work without catching up after stalls',()=>{
  for(const ms of [0,10,125,132]){
    assert.equal(syncDelay(ms,true,false)+ms,140)
    assert.equal(syncDelay(ms,false,false)+ms,180)
  }
  assert.equal(syncDelay(600,true,false),6)
  assert.equal(syncDelay(80,true,false,true),420)
  assert.equal(syncDelay(300,true,true),2500)
})

test('fresh key presses and touch movement preempt idle batches but respect pressure',()=>{
  const pacer=inputPacer()
  const idle=['step',0,0,false]
  pacer.sent(0)
  assert.equal(pacer.deadline(idle,20,false),100)
  assert.equal(pacer.deadline(['key',true,'w'],25,false),29)
  pacer.sent(29)
  assert.equal(pacer.deadline(['key',true,' '],30,false),109)
  assert.equal(pacer.deadline(idle,2000,false),2004)
  assert.ok(pacer.active(2001),'held keyboard movement remains active')
  pacer.sent(2004)
  assert.equal(pacer.deadline(['step',1,0,false],2010,false),2014)
  assert.equal(pacer.deadline(['step',1,0,true],2015,true),2135)
  pacer.deadline(['release'],2100,false)
  assert.equal(pacer.active(3400),false)
})

test('the server duration includes queueing and only comes off the round trip once',()=>{
  let now=0
  const win=socketWindow(()=>{},()=>now)
  win.enqueue(1,'sync')
  now=510
  win.acknowledge(1,true,[350,10])
  assert.equal(win.syncMs,510)
  assert.equal(win.queueMs,350)
  assert.equal(win.serverMs,360)
  assert.equal(win.pingMs,150)
  win.enqueue(2,'sync')
  now+=100
  win.acknowledge(2,true,[30,5])
  assert.equal(win.pingMs,Math.round(win.syncMs-win.serverMs))
  now+=3000
  assert.deepEqual([win.syncMs,win.serverMs,win.queueMs,win.pingMs],[null,null,null,null])
  for(const invalid of [undefined,[50,-25],[1000,0]]){
    win.enqueue(3,'sync')
    now+=60
    win.acknowledge(3,true,invalid)
    assert.equal(win.syncMs,60)
    assert.equal(win.pingMs,60)
    assert.equal(win.serverMs,null)
  }
})

test('movement patches preserve identity, reset on leave and never omit changed metadata',()=>{
  const p={id:'p',name:'Finch',friend:true,pos:{r:0,i:1,j:1,x:2,y:5,dir:0,style:'bow'}}
  const q={...p,pos:{...p.pos,x:12.5,y:9,walking:true,swing:false,dir:1}}
  const view=new Map(),motion=[]
  applyRoster(view,{gone:[],updates:[structuredClone(p)]})
  assert.ok(appendMotion(motion,p,p))
  assert.ok(appendMotion(motion,p,q))
  assert.equal(motion.length,1)
  assert.deepEqual(applyRoster(view,{gone:[],updates:[],motion}),[q])
  for(const change of [{friend:false},{name:'Jay'},{pos:{...q.pos,skullUntil:90}},
    {pos:{...q.pos,style:'gun'}},{pos:{...q.pos,inside:'bank'}},{pos:{...q.pos,i:2}}]){
    assert.equal(appendMotion(motion,q,{...q,...change}),false)
  }
  assert.deepEqual(applyRoster(view,{gone:['p'],updates:[],motion}),[])
})
