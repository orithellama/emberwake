import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {guard,incoming} from '../public/adventure.js'
import {bladeFX,damageLabels,guardFX} from '../public/art/battle.js'
import {hostileBolt} from '../public/art/ballistics.js'
import {swingFrame} from '../public/art/motion.js'
import {battleLight,recoil} from '../public/art/combat-light.js'
import {pressureWaves} from '../public/art/environment.js'

test('blade, impact and recoil share the contact frame without delaying damage',()=>{
  const game=new Game(newGame(10))
  const foe=game.zone.objects.find(o=>o.kind==='slime')
  Object.assign(foe,{x:game.s.x+24,y:game.s.y,hp:500,max:500})
  game.attack(foe)
  assert.ok(foe.hp<500)
  const fx=game.fx.find(f=>f.blade)
  assert.equal(fx.contact,true)
  assert.ok(fx.hitTime>0&&fx.hitTime<=.06)
  assert.equal(swingFrame(game.swing,fx.hitTime),5)
  assert.equal(swingFrame(game.swing,game.swing.ttl),11)
  const draw=o=>{
    const pixels=[]
    bladeFX((...a)=>pixels.push(a),o,24,0,0,0,.4,3)
    return pixels
  }
  const cut=draw(fx)
  assert.ok(cut.length>draw({...fx,contact:false}).length)
  for(const combo of [1,2])assert.notDeepEqual(cut,draw({...fx,combo}))
  assert.deepEqual(pressureWaves([{...fx,contact:false}],0,0),[])
})

test('a shield shows the parry window and responds only to a guarded hit',()=>{
  const game=new Game(newGame(10))
  game.face=[1,0]
  const attacker={kind:'slime',x:game.s.x+8,y:game.s.y}
  const colors=()=>{
    const seen=new Set()
    guardFX((x,y,w,h,tint)=>seen.add(tint),game,0,0)
    return seen
  }
  assert.ok(guard(game))
  assert.ok(colors().has('#ffdd68'))
  assert.equal(incoming(game,10,{...attacker,x:game.s.x-8}),10)
  assert.ok(!game.fx.some(o=>o.deflect))
  assert.equal(incoming(game,10,attacker),0)
  assert.ok(game.fx.some(o=>o.deflect&&o.perfect))
  game.time+=2
  assert.ok(guard(game))
  game.time+=.32
  assert.ok(colors().has('#7deaff'))
  assert.equal(incoming(game,10,attacker),3)
  assert.ok(game.fx.some(o=>o.deflect&&!o.perfect))
})

test('rapid hit numbers clear the target and nearby windup warnings',()=>{
  const cell={},image={height:42}
  const list=[{o:{id:'a',hp:20,max:80},cell,image,x:0,y:120},
    {o:{id:'b',hp:30,max:30,state:'windup'},cell,image,x:7,y:97}]
  const fx={x:0,y:98,life:.8,ttl:.8,damage:true,text:'−100',victim:'a',side:1}
  const labels=damageLabels([fx,fx,{...fx,text:'−99'},{...fx,life:0},{shot:{},damage:50}],list,cell,0,0)
  assert.equal(labels.length,3)
  assert.equal(labels[0].text,'−99')
  assert.ok(labels[0].y<=97-42-31)
  for(let i=1;i<labels.length;i++)assert.ok(labels[i-1].y-labels[i].y>=13)
})

test('enemy spells have distinct silhouettes and player impact follows the attacker',()=>{
  const shot=native=>{
    const dots=[]
    const o={dx:0,dy:1,caster:{kind:'thornling',native}}
    hostileBolt((...a)=>dots.push(a),()=>{},o,5,6,3,3)
    for(const a of dots)assert.ok(a.slice(0,4).every(Number.isFinite))
    return JSON.stringify(dots)
  }
  assert.equal(new Set([{}, {shape:'spider'}, {element:'fire'}, {element:'frost'}].map(shot)).size,4)
  const game=new Game(newGame(10))
  game.face=[1,0]
  game.hurt=0
  game.takeHit(10,{kind:'demon',x:game.s.x,y:game.s.y+8})
  const flash=game.fx.find(f=>f.incoming)
  assert.deepEqual([flash.dx,flash.dy],[0,-1])
  game.hurt=0
  game.takeHit(1,{exposure:true})
  assert.equal(game.fx.filter(f=>f.incoming).length,1)
})

test('local light and ground disturbances have a budget and respect reduced motion',async t=>{
  const fx={x:10,y:10,life:.47,ttl:.5,slam:true,nova:44,color:'#ffab55'}
  const game={s:{x:2,y:0},fx:Array(14).fill(fx)}
  const g={canvas:{width:100,height:100},save(){},restore(){}}
  const layers=[]
  const glow=(...args)=>layers.push([g.globalCompositeOperation,...args])
  battleLight(g,game,0,0,glow,1)
  assert.equal(layers.length,0)
  battleLight(g,game,0,0,glow,3)
  assert.equal(layers.length,16)
  assert.deepEqual(layers.slice(0,2).map(a=>a[0]),['destination-out','source-over'])
  assert.equal(pressureWaves(game.fx,2,4).length,8)
  assert.deepEqual(pressureWaves([{fall:true,life:.75,ttl:1,side:1}],2,4),[])
  assert.deepEqual(recoil(game),[0,2])
  assert.deepEqual(recoil({...game,buildCamera:{}}),[0,0])
  const original=globalThis.matchMedia
  globalThis.matchMedia=()=>({matches:true})
  t.after(()=>{if(original)globalThis.matchMedia=original
    else delete globalThis.matchMedia})
  const quiet=await import('../public/art/combat-light.js?quiet')
  assert.deepEqual(quiet.recoil(game),[0,0])
  quiet.battleLight(g,game,0,0,glow,3)
  assert.equal(layers.length,16)
})
