import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {huntDelay} from '../public/respawn.js'
import {guardSprite,tickTownDefense,townGuards} from '../public/town-defense.js'
import {W,H} from '../public/world.js'

function arrival(extra={}){
  const g=new Game(newGame(413))
  const e={kind:'slime',id:'0:0:-1:#15',x:0,y:-H/2+6,hp:30,max:30,phase:1,
    homeX:0,homeY:-H/2+6,pursuit:true,stunned:10,...extra}
  g.zone.objects.push(e)
  return {g,e}
}
function advance(g,n){
  for(let i=0;i<n;i++){
    g.time+=.05
    g.fx=g.fx.filter(f=>(f.life-=.05)>0)
    tickTownDefense(g,.05)
  }
}

test('a live slime follows the courier from the meadow into port and is retired at home',()=>{
  const g=new Game(newGame(413))
  g.jump(-1,0,W/2-1,0)
  const meadow=g.zone
  const slime=meadow.objects.find(o=>o.kind==='slime'&&!o.native&&!o.elite&&!o.gone)
  Object.assign(slime,{x:W/2-15,y:0,alert:g.time+10})
  g.tick(.05,1)
  assert.equal(g.zone.type,'harbor')
  assert.ok(g.zone.objects.includes(slime))
  assert.equal(slime.x,-W/2-15)
  assert.equal(townGuards(g).length,0)
  let intercepted=false
  for(let n=0;n<140&&!slime.gone;n++){
    g.tick(.05,n<12?1:0)
    if(slime.x>=-W/2&&slime.hp>0&&slime.hp<slime.max&&townGuards(g).length)intercepted=true
  }
  assert.ok(intercepted)
  assert.ok(slime.gone)
  assert.equal(g.s.kills,0)
  assert.ok(g.s.changes[slime.id].returnAt>g.s.huntTime)
  g.s.huntTime+=huntDelay
  g.jump(meadow.i,meadow.j,0,0)
  const restored=g.zone.objects.filter(o=>o.id===slime.id&&!o.gone)
  assert.equal(restored.length,1)
  assert.equal(restored[0].hp,slime.max)
  assert.ok(!restored[0].guarded)
})

test('archers walk into range, draw and release before damaging a pursuer in stages',()=>{
  const {g,e}=arrival()
  const original=g.zone.objects.length
  const animate=o=>guardSprite((kind,v,frame,dir,r,pose)=>{
    assert.ok(frame>=0&&frame<12)
    assert.ok(dir>=0&&dir<=3)
    return pose
  },o,g.time,0)
  advance(g,1)
  const guards=townGuards(g)
  assert.equal(guards.length,2)
  assert.equal(g.zone.objects.length,original)
  assert.ok(guards.some(o=>animate(o)==='walk:bow'))
  const start=guards.map(o=>[o.x,o.y])
  advance(g,11)
  assert.notDeepEqual(guards.map(o=>[o.x,o.y]),start)
  assert.ok(guards.some(o=>animate(o)==='strike:bow'))
  advance(g,6)
  const shot=g.fx.find(f=>f.guardShot)
  assert.equal(shot.to,e)
  assert.equal(e.hp,e.max)
  const x=shot.x,y=shot.y
  advance(g,1)
  assert.ok(shot.x!==x||shot.y!==y)
  advance(g,8)
  assert.ok(e.hp>0&&e.hp<e.max)
  assert.equal(e.guarded,e.max-e.hp)
  assert.ok(g.fx.some(f=>f.damage&&f.victim===e.id))
  advance(g,100)
  assert.ok(e.gone)
  assert.equal(e.guarded,e.max)
  assert.equal(g.s.changes[e.id].returnAt,g.s.huntTime+huntDelay)
  assert.equal(townGuards(g).length,0)
})

test('a guard kill and a player finishing a guard-weakened foe both withhold rewards',()=>{
  for(const finish of [false,true]){
    const {g,e}=arrival()
    const {kills,xp,bag:{coin}}=g.s
    const loot=()=>g.zone.objects.filter(o=>o.kind==='pickup').length
    const before=loot()
    for(let n=0;n<110&&!e.gone;n++){
      g.tick(.05)
      if(finish&&e.guarded>=e.max/2){
        assert.ok(e.hp>0)
        g.defeat(e)
      }
    }
    assert.ok(e.gone)
    assert.equal(g.s.kills,kills)
    assert.equal(g.s.xp,xp)
    assert.equal(g.s.bag.coin,coin)
    assert.equal(loot(),before)
  }
})

test('the patrol only attacks ordinary intruders on its side of the town boundary',()=>{
  const {g,e}=arrival()
  const excluded=[{pursuit:false},{y:-H/2-1},{y:H/2},{kind:'cow'},{observing:true},
    {elite:{}},{boss:true},{worldBoss:true},{native:{lair:true}},{native:{veteran:true}},
    {champion:true},{profile:{}},{story:true},{ambush:0},{raid:true},{retinue:true},{hellBeast:true}]
  g.zone.objects=excluded.map(props=>({...e,...props}))
  advance(g,80)
  assert.equal(townGuards(g).length,0)
  assert.ok(g.zone.objects.every(o=>o.hp===o.max))
  g.zone.objects=[e]
  g.zone.type='meadow'
  g.zone.estateName='Home'
  g.s.realms[0].d.charter=1
  advance(g,1)
  assert.equal(townGuards(g).length,0)
  g.s.realms[0].d.charter=3
  advance(g,1)
  assert.equal(townGuards(g).length,2)
  g.jump(0,0,0,70,'room-bank')
  assert.equal(townGuards(g).length,0)
})

test('a change of ownership cancels arrows already in flight',()=>{
  const {g,e}=arrival()
  advance(g,18)
  assert.ok(g.fx.some(f=>f.guardShot))
  e.observing=true
  advance(g,100)
  assert.equal(e.hp,e.max)
  assert.equal(townGuards(g).length,0)
  let retired=0
  g.living={retire(game,target,options){
    assert.equal(target,e)
    assert.equal(options.guard,true)
    retired++
    return true
  }}
  e.observing=false
  advance(g,120)
  assert.equal(retired,1)
  assert.equal(g.s.changes[e.id],undefined)
})

test('night hunters leave no persistent retirement record',()=>{
  const {g,e}=arrival({kind:'demon',nightborn:true})
  advance(g,120)
  assert.ok(e.gone)
  assert.equal(g.s.changes[e.id],undefined)
})
