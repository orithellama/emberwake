import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {monsters,generate,layout} from '../public/world.js'
import {wards} from '../public/districts.js'
import {bloomEnemies} from '../public/bloomreach-enemies.js'
import {enemyFX} from '../public/art/battle.js'
import {byId} from '../public/catalogue.js'

const enemies=z=>z.objects.filter(e=>monsters.includes(e.kind))
const natives=z=>enemies(z).filter(e=>bloomEnemies[e.kind])
test('Bloomreach packs have distinct opening threats, safe towns and at most one elite',()=>{
  const seen=new Set()
  for(const seed of [413,782]){
    const harbor=generate(seed,0,0,0,'',true)
    assert.deepEqual(enemies(harbor).map(e=>e.kind),['slime','slime'])
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const z=generate(seed,0,i,j,'',true)
      assert.deepEqual(z,generate(seed,0,i,j,'',true))
      if(wards.includes(z.type))assert.equal(enemies(z).length,0)
      if(!enemies(z).length||z.type==='harbor')continue
      const pack=natives(z)
      assert.ok(pack.length)
      assert.equal(new Set(enemies(z).slice(0,3).map(e=>e.kind)).size,3)
      assert.ok(pack.filter(e=>e.kind==='mossguard').length<=1)
      for(const e of pack){
        seen.add(e.kind)
        assert.ok(e.max>=66&&e.max===e.hp)
        assert.equal(e.element,bloomEnemies[e.kind].element)
        assert.equal(byId.get('creature-'+e.kind).stats.Hit,bloomEnemies[e.kind].damage)
      }
    }
    for(let r=0;r<4;r++){
      const {dungeon}=layout(seed,r,true)
      const deep=generate(seed,r,...dungeon,'deep4',true)
      assert.equal(natives(deep).filter(o=>o.kind==='mossguard').length,r===0?1:0)
      if(r)for(let i=0;i<8;i++)assert.equal(natives(generate(seed,r,i,2,'',true)).length,0)
    }
  }
  assert.deepEqual(seen,new Set(Object.keys(bloomEnemies)))
})

test('a defeated native stays gone across save and reload without moving other objects',()=>{
  const g=new Game(newGame(413))
  g.jump(-1,0,0,0)
  const [e]=natives(g.zone),ids=g.zone.objects.map(o=>o.id)
  g.hit(e,999,'sword')
  const restored=new Game(structuredClone(g.s))
  assert.deepEqual(restored.zone.objects.map(o=>o.id),ids)
  const dead=restored.zone.objects.find(o=>o.id===e.id)
  assert.ok(dead.gone)
  assert.equal(dead.kind,e.kind)
  assert.equal(restored.s.kills,1)
})

function duel(kind,d=32){
  const g=new Game(newGame(413)),s=g.s,p=bloomEnemies[kind]
  const e={kind,id:'fixture',x:s.x+d,y:s.y,hp:p.hp,max:p.hp,alert:30,phase:.5}
  g.zone.objects=[e]
  g.zone.type='meadow'
  g.hurt=0
  g.tick(.01)
  assert.equal(e.state,'windup',kind)
  assert.equal(s.hp,g.max)
  return {g,e,s,p}
}
function run(g,seconds,hz=60){
  for(let n=0;n<Math.round(seconds*hz);n++)g.tick(1/hz)
}
test('all six species warn even at low detail, then land a single listed attack on a stationary target',()=>{
  for(const kind of Object.keys(bloomEnemies))for(const fps of [30,120]){
    const {g,e,s,p}=duel(kind)
    const marks=[]
    enemyFX((...args)=>marks.push(args),{o:e,footX:e.x,footY:e.y},g.time+p.delay/2,1)
    assert.ok(marks.length>0&&marks.every(m=>m.slice(0,4).every(Number.isFinite)),kind)
    run(g,p.delay-.05,fps)
    assert.equal(s.hp,g.max,kind)
    run(g,.48,fps)
    assert.equal(s.hp,g.max-p.damage,kind)
  }
})
test('fleeing a warning avoids a slam, charge, leap, spore burst or volley',()=>{
  for(const kind of Object.keys(bloomEnemies)){
    const {g,e,s,p}=duel(kind)
    const aim=structuredClone(e.aim)
    s.y+=89
    run(g,p.delay-.05)
    assert.deepEqual(e.aim,aim)
    run(g,.52)
    assert.equal(s.hp,g.max,kind)
    if(kind==='reedstalker'){
      assert.equal(e.x,0)
      assert.equal(e.y,s.y-89)
    }
  }
})
test('darts follow all three thorn lanes and the moth takes a second aim',()=>{
  const {g,e,p}=duel('thornling',83)
  const lanes=e.aim.rays
  assert.equal(lanes.length,3)
  assert.ok(lanes[1].y*lanes[2].y<0)
  run(g,p.delay+.04)
  assert.deepEqual(g.fx.filter(f=>f.bolt).map(f=>({x:f.dx,y:f.dy})),lanes)
  const moth=duel('duskwing',80)
  moth.s.y+=55
  run(moth.g,moth.p.delay+.04)
  assert.ok(moth.e.aim.second)
  assert.ok(moth.e.aim.y>0)
  const next=moth.e.aim.y
  moth.s.y-=100
  run(moth.g,moth.p.followUp)
  assert.ok(moth.g.fx.some(f=>f.bolt&&f.dy===next))
  assert.equal(moth.e.state,'wait')
})
test('a boar charge colliding with cover is stunned and cannot hit through it',()=>{
  const {g,e,s}=duel('tuskboar',79)
  g.zone.objects.push({kind:'tree',x:42,y:s.y})
  run(g,1.02)
  assert.ok(e.stunned>.5)
  assert.ok(e.x>42)
  assert.equal(s.hp,g.max)
})
test('a long-range wind-up and darts in flight block an otherwise safe teleport',()=>{
  const {g,e,s,p}=duel('thornling',118)
  assert.equal(g.canRest(),false)
  s.y+=100
  run(g,p.delay+.03)
  assert.equal(e.state,'wait')
  assert.ok(g.fx.some(o=>o.bolt))
  assert.equal(g.canRest(),false)
  run(g,p.reach/p.bolt+.03)
  assert.equal(g.canRest(),true)
})
