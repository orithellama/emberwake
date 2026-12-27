import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daylight,lampPower,castShadows,streetLight,nightfall} from '../public/art/lighting.js'
import {GraphicsBudget} from '../public/art/budget.js'
import {firePower,weather} from '../public/climate.js'
import {Game,newGame} from '../public/game.js'
import {nightState,nightRules} from '../public/night.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {onStreet} from '../public/art/footprints.js'
import {occupiedBase} from '../public/obstacles.js'
import {buildIssue,placeCamp,quickFire} from '../public/build.js'

test('camp light stays local while ambient night exposure follows only the clock',()=>{
  const game=new Game(newGame(413))
  game.s.minutes=1320
  game.s.x=game.s.y=0
  game.zone.objects=[]
  function render(){
    const result={glows:[]}
    const ctx={save(){},restore(){},fillRect(){result.tint=this.fillStyle}}
    const glow=(x,y,r,c)=>result.glows.push({x,y,r,c})
    nightfall(ctx,game,nightState(game),[],512,288,256,144,glow)
    return result
  }
  const dark=render()
  assert.match(dark.tint,/0\.82\)$/)
  assert.equal(dark.glows.length,1)
  game.zone.objects.push({kind:'fire',x:game.s.x+28,y:game.s.y})
  const camp=render()
  assert.equal(camp.tint,dark.tint)
  assert.deepEqual(camp.glows[0],dark.glows[0])
  assert.equal(camp.glows.length,3)
  for(const {x,r,c} of camp.glows.slice(1)){
    assert.equal(x,284)
    assert.ok(r<=nightRules.campGlow&&r>0)
    assert.notEqual(c,'#fff')
  }
  game.s.minutes=720
  assert.deepEqual(render(),{glows:[]})
})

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
  const light=game=>{
    const camp=game.s.camps[game.zone.key]
    return nightState(game).lights.find(o=>o.x===camp.x-game.s.x&&o.y===camp.y-game.s.y)
  }
  assert.equal(light(g).power,1)
  s.minutes+=18
  const next=new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(light(next).power,light(g).power)
  next.s.minutes+=18
  assert.ok(light(next).power<.4)
  assert.equal(nightState(next).safe,true)
  assert.deepEqual(next.s.respawn,g.s.respawn)
})

test('the Fire shortcut finds a clear campsite beside streets, plazas and dirt trails',()=>{
  const g=new Game(newGame(413)),{s}=g
  s.bag.wood=12
  s.minutes=1290
  for(const area of [[0,0,0,-42],g.goals.city,g.goals.village,[-3,0,171,-140]]){
    g.jump(...area)
    const z=g.zone,wood=s.bag.wood
    assert.ok(z.roads?onStreet(z,s.x,s.y,[0,0]):g.ground==='dirt')
    g.hot(5)
    const camp=s.camps[z.key]
    assert.equal(s.bag.wood,wood-2)
    assert.ok(camp)
    assert.ok(nightState(g).safe)
    assert.ok(!onStreet(z,camp.x,camp.y,[13,27]))
    for(let x=camp.x-13;x<camp.x+13;x++)for(let y=camp.y-27;y<=camp.y;y++){
      assert.ok(!['dirt','wood','water'].includes(landscape(z,x,y)))
    }
    const p=s.respawn
    assert.deepEqual([p.x,p.y],[camp.x,camp.y+6])
    assert.equal(terrainBlock(z,p.x,p.y),'')
    assert.equal(occupiedBase(z,p.x,p.y),false)
    for(let i=1;i<100;i++){
      const x=s.x+(camp.x-s.x)*i/100,y=s.y+(camp.y-s.y)*i/100
      assert.equal(terrainBlock(z,x,y),'')
      assert.notEqual(landscape(z,x,y),'water')
    }
  }
})

test('relighting removes only the previous quick fire and a blocked site spends nothing',()=>{
  const g=new Game(newGame(413)),{zone:z,s}=g
  s.bag.wood=6
  g.hot(5)
  const old=s.camps[z.key]
  assert.ok(old)
  z.objects.push({kind:'garden',x:old.x,y:old.y})
  g.craft('fire')
  assert.notDeepEqual(s.camps[z.key],old)
  assert.equal(z.objects.filter(o=>o.placed).length,1)
  assert.ok(z.objects.some(o=>o.kind==='fire'&&!o.placed))
  const before=structuredClone(s)
  z.plaza=[0,0,300,300]
  assert.match(g.blocked({id:'fire',cost:{wood:2}}),/clear ground/)
  g.hot(5)
  assert.deepEqual(s,before)
})

test('Build mode protects the full flame overhang and accepts the same clear ground as the shortcut',()=>{
  const g=new Game(newGame(413)),{zone:z,s}=g
  s.bag.wood=4
  z.objects=[]
  const x=-48,y=-14
  assert.equal(onStreet(z,x,y,[10,12]),false)
  assert.equal(onStreet(z,x,y,[13,27]),true)
  assert.match(placeCamp(g,'fire',x,y),/paths/)
  assert.equal(s.bag.wood,4)
  const spot=quickFire(g)
  assert.ok(spot)
  assert.equal(buildIssue(g,'fire',spot.x,spot.y),'')
  assert.equal(placeCamp(g,'fire',spot.x,spot.y),'')
  assert.equal(s.bag.wood,2)
  assert.deepEqual([s.respawn.x,s.respawn.y],[spot.x,spot.y+6])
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
