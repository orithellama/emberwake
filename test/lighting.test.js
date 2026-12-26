import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daylight,lampPower,castShadows,streetLight} from '../public/art/lighting.js'
import {GraphicsBudget} from '../public/art/budget.js'
import {firePower,weather} from '../public/climate.js'
import {Game,newGame} from '../public/game.js'
import {nightState} from '../public/night.js'

test('solar shadows reverse across noon, shorten overhead, and streetlights turn on in sequence',()=>{
  const s=newGame(413)
  const sun=minutes=>daylight({...s,minutes})
  assert.ok(sun(480).dx>0&&sun(960).dx<0)
  assert.ok(sun(720).dy<sun(480).dy)
  assert.equal(sun(0).strength,0)
  const lamps=[{x:0,y:0},{x:1,y:0}]
  assert.deepEqual(lamps.map(o=>lampPower(sun(720),o)),[0,0])
  assert.deepEqual(lamps.map(o=>lampPower(sun(1077),o)),[1,0])
  assert.deepEqual(lamps.map(o=>lampPower(sun(1200),o)),[1,1])
})

test('rain dims a flame progressively across adjacent watches, then it dries',()=>{
  const s=newGame(413)
  const power=(minutes,o={})=>firePower({...s,minutes},o)
  assert.equal(weather({...s,minutes:1170}),'rain')
  assert.equal(power(1170),1)
  assert.ok(power(1178)>power(1189)&&power(1189)>power(1206))
  assert.ok(power(1206)>.30&&power(1206)<.34)
  assert.equal(power(1260),power(1206))
  assert.equal(power(1350),power(1260))
  assert.ok(power(1362)>power(1350)&&power(1362)<1)
  assert.equal(power(1374),1)
  assert.equal(firePower({...s,minutes:1290,inside:'cave'},{}),1)
  assert.equal(power(1290,{camp:{litAt:1290}}),1)
  assert.ok(power(1290,{camp:{litAt:1272}})>.6)
  assert.equal(power(1350,{litAt:1342}),power(1349,{litAt:1341}))
})

test('a fresh camp during rain dims gradually and stays a safe checkpoint after reload',()=>{
  const s=newGame(413)
  s.minutes=1200;s.bag.wood=4
  const g=new Game(s)
  g.craft('fire')
  const light=game=>nightState(game).lights.find(o=>o.x===0&&Math.abs(o.y)<=4)
  assert.equal(light(g).power,1)
  s.minutes+=18
  const next=new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(light(next).power,light(g).power)
  next.s.minutes+=18
  assert.ok(light(next).power<.4)
  assert.equal(nightState(next).safe,true)
  assert.deepEqual(next.s.respawn,g.s.respawn)
})

test('adaptive graphics ignores isolated stalls, recovers slowly and respects fixed quality',()=>{
  const auto=new GraphicsBudget(3),fixed=new GraphicsBudget(3,false)
  const frames=(n,ms)=>{for(let i=0;i<n;i++){auto.observe(ms);fixed.observe(ms)}}
  frames(32,34);frames(1,2500)
  assert.equal(auto.detail,3)
  frames(90,34)
  assert.equal(auto.detail,2)
  frames(120,34)
  assert.equal(auto.detail,1)
  frames(11*63,16)
  assert.equal(auto.detail,1)
  frames(14*63,16)
  assert.equal(auto.detail,3)
  assert.equal(fixed.detail,3)
})

function layer(){
  const calls=[]
  const c={calls,canvas:{},globalAlpha:1,globalCompositeOperation:'source-over',
    createRadialGradient(){return {addColorStop(){}}}}
  for(const name of ['clearRect','drawImage','translate','scale','save','restore','setTransform','resetTransform','fillRect']){
    c[name]=(...args)=>calls.push([name,...args])
  }
  return c
}

test('shadows anchor to the bridge deck at all qualities and clear when entering a cabin',t=>{
  const before=globalThis.document
  t.after(()=>{
    if(before)globalThis.document=before
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:layer})}
  const item={o:{kind:'hero'},image:{width:24,height:28},x:50,y:43,footX:47,footY:52}
  const s=newGame(413),mask=layer()
  for(const q of [1,2,3]){
    const ground=layer()
    mask.calls.length=0
    castShadows(ground,mask,[item],daylight(s),160,96,0,q)
    const transform=mask.calls.find(c=>c[0]==='setTransform')
    assert.ok(transform[3]<0&&transform[4]<0)
    assert.deepEqual(transform.slice(-2),[47,52])
    assert.ok(ground.calls.some(c=>c[0]==='drawImage'&&c[1]===mask.canvas))
    assert.equal(mask.globalCompositeOperation,'source-over')
    mask.calls.length=0
    ground.calls.length=0
    castShadows(ground,mask,[item],daylight({...s,inside:'cabin'}),160,96,0,q)
    assert.ok(mask.calls.some(c=>c[0]==='clearRect'))
    assert.ok(!mask.calls.some(c=>c[0]==='drawImage'))
    assert.ok(!ground.calls.some(c=>c[0]==='drawImage'&&c[1]===mask.canvas))
    const contact=ground.calls.find(c=>c[0]==='drawImage')
    assert.equal(contact[6]+contact[8]/2,47)
    assert.ok(Math.abs(contact[7]+contact[9]/2-52)<=1)
  }
  // In darkness the nearer lamp casts away from its hanging socket,
  // independent of the direction of the previous solar shadow.
  const night=daylight({...s,minutes:1200})
  const lamp={o:{kind:'lantern',x:52,y:53},x:52,y:53,image:{width:19,height:39}}
  mask.calls.length=0
  castShadows(layer(),mask,[item,lamp],night,160,96,0,2)
  const casts=mask.calls.filter(c=>c[0]==='setTransform')
  assert.equal(casts.length,1)
  assert.ok(casts[0][3]>0)
  assert.deepEqual(casts[0].slice(-2),[47,52])
})

test('lantern halos align with the painted glass, turn off at dawn and stay out of interiors',()=>{
  const s=newGame(413),g=layer(),item={o:{kind:'lantern',x:13,y:7},x:30,y:85}
  for(const q of [1,2,3]){
    const halos=[]
    const glow=(x,y)=>halos.push([x,y])
    streetLight(g,item,daylight({...s,minutes:1200}),5,.5,glow,q)
    assert.deepEqual(halos,[[34,62],[34,62]])
    halos.length=0
    streetLight(g,item,daylight({...s,minutes:400}),5,0,glow,q)
    streetLight(g,item,daylight({...s,minutes:1200,inside:'cave'}),5,.5,glow,q)
    assert.equal(halos.length,0)
  }
})
