import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {moves,steer} from '../public/enemies.js'
import {monsterHP} from '../public/world.js'
import {enemyFX} from '../public/art/battle.js'
import {byId} from '../public/catalogue.js'

function encounter(kind,range=32){
  const g=new Game(newGame(413))
  const hp=monsterHP(kind,0)
  const e={kind,id:'target',x:range,y:g.s.y,hp,max:hp,alert:30,phase:.5}
  g.zone.objects=[e]
  g.zone.type='meadow'
  g.hurt=0
  const advance=()=>{
    g.time=e.until
    return steer(g,e,0)
  }
  steer(g,e,0)
  assert.equal(e.state,'windup')
  return {g,e,s:g.s,p:moves[kind],advance}
}

test('the bestiary uses the same damage, warnings and recovery as each non-boss attack',()=>{
  for(const [kind,p] of Object.entries(moves)){
    const stats=byId.get('creature-'+kind).stats
    assert.equal(stats.Hit,p.damage)
    assert.equal(stats.Contact,p.contact||0)
    assert.equal(stats.Warning,p.delay+' s')
    assert.equal(stats.Recovery,p.rest+' s')
    if(p.followUp)assert.equal(stats['Second warning'],p.followUp+' s')
    // Even with late realm and floor bonuses, a fresh courier survives one full hit.
    assert.ok(p.damage+6+2<newGame(413).hp)
  }
})

test('double dives commit twice, first to the old position and then to the new one',()=>{
  const {e,s,p,advance}=encounter('bat')
  const y=s.y
  s.y+=31
  advance()
  assert.equal(advance(),false)
  assert.equal(e.y,y)
  assert.equal(e.state,'windup')
  assert.ok(e.aim.second&&e.aim.y>0)
  assert.ok(Math.abs(e.until-e.windup-p.followUp)<1e-6)
  const second=structuredClone(e.aim)
  s.y-=65
  advance()
  assert.deepEqual(e.aim,second)
  assert.equal(advance(),false)
  assert.equal(e.state,'wait')
})

test('a sidestepped demon rush leaves a marked aftershock, but cover cancels it',()=>{
  for(const blocked of [false,true]){
    const {g,e,s,p}=encounter('demon',78)
    if(blocked)g.zone.objects.push({kind:'tree',x:40,y:e.y})
    s.y+=48
    for(let i=0;i<75;i++)g.tick(1/60)
    assert.equal(s.hp,g.max)
    if(blocked){
      assert.equal(e.state,'wait')
      assert.ok(e.x>40)
      continue
    }
    assert.ok(e.aim.second)
    assert.equal(e.aim.radius,p.aftershock)
    assert.equal(e.aim.length,0)
    s.x=e.x;s.y=e.y
    while(g.time<e.until-.02)g.tick(1/60)
    assert.equal(s.hp,g.max)
    g.tick(.03)
    assert.equal(s.hp,g.max-p.damage)
    assert.equal(e.state,'wait')
  }
})

test('the warning for each volley exactly matches the launched rays',()=>{
  for(const [kind,counts] of [['thornling',[3,5,3]],['duskwing',[1,3]],['wraith',[3]]]){
    const {e,g,advance}=encounter(kind,75)
    for(const count of counts){
      if(e.state==='wait')advance()
      assert.equal(e.state,'windup')
      const rays=e.aim.rays
      assert.equal(rays.length,count)
      const pixels=[]
      enemyFX((...p)=>pixels.push(p),{o:e,footX:e.x,footY:e.y},(e.windup+e.until)/2,1)
      for(const ray of rays)assert.ok(pixels.some(([x,y])=>Math.hypot(x-e.x-ray.x*e.aim.length/2,y-e.y-ray.y*e.aim.length/2)<1))
      g.fx.length=0
      advance()
      assert.deepEqual(g.fx.filter(f=>f.bolt).map(f=>({x:f.dx,y:f.dy})),rays)
    }
  }
})

test('alternating flank bursts telegraph both impacts, lock their targets and leave a safe route',()=>{
  for(const kind of ['mossguard','sporecap'])for(const side of [0,1,-1]){
    const {e,g,s,advance}=encounter(kind)
    assert.equal(e.aim.flanks,undefined)
    advance()
    advance()
    assert.equal(e.aim.flanks.length,2)
    const pixels=[]
    enemyFX((...p)=>pixels.push(p),{o:e,footX:e.x,footY:e.y},e.windup,1)
    for(const f of e.aim.flanks){
      assert.ok(pixels.some(([x,y,w])=>x===e.x+f.x+f.radius-2&&y===e.y+f.y-2&&w===4))
    }
    const f=e.aim.flanks[side>0?0:1]
    s.x=side?e.x+f.x:e.x-90
    s.y=side?e.y+f.y:e.y
    g.fx.length=0
    assert.equal(advance(),!!side)
    assert.equal(g.fx.filter(f=>f.nova).length,3)
  }
})
