import test from 'node:test'
import assert from 'node:assert/strict'
import { sortie, proceed, advance, collect, flightPages, walls, gate } from '../public/dogfight.js'
import { Game, newGame } from '../public/game.js'

function hold(run,seconds,input,fps=60){
  for(let i=0;i<Math.round(seconds*fps);i++)advance(run,input,1/fps)
}

test('waiting for input is safe, and the first move starts a live interception',()=>{
  const b=sortie(3,321)
  hold(b,30,{})
  assert.equal(b.time,0)
  assert.equal(b.pilot.hp,b.pilot.max)
  const y=b.foes[0].y
  hold(b,2,{x:1,y:-1})
  assert.ok(b.pilot.x<=197 && b.pilot.y>=39)
  assert.notEqual(b.foes[0].y,y)
  assert.ok(b.bolts.some(shot=>shot.hostile))
  assert.ok(b.cometCount>0)
  assert.equal(proceed(b),false)
})

test('comets cause damage and dash immunity blocks it without allowing rapid dash spam',()=>{
  for(const dash of [false,true]){
    const b=sortie(1)
    const rock={x:b.pilot.x,y:b.pilot.y,r:9,vx:-10,vy:0}
    b.comets=[rock,{...rock}]
    advance(b,{dash,x:1},1/60)
    assert.equal(b.pilot.hp,dash?8:7)
    assert.equal(b.comets.length,0)
    if(dash){
      hold(b,.25,{dash:true,x:1})
      assert.ok(b.pilot.dash<=0)
      assert.ok(b.pilot.dashCD>0)
    }
  }
})

test('ship modules improve interceptions on every retry and leave boarding suits and sidearms alone',()=>{
  for(let tier=1;tier<=3;tier++){
    const upgrades={plating:tier,thrusters:tier,cannons:tier}
    const b=sortie(1,413,false,upgrades)
    assert.equal(b.pilot.hp,8+2*tier)
    advance(b,{dash:true,fire:true},1/120)
    assert.equal(b.pilot.dashCD,(145-15*tier)/100)
    assert.equal(b.pilot.cd,.14/(1+15*tier/100))
    b.phase='defeat'
    assert.ok(proceed(b))
    assert.deepEqual(b,sortie(1,413,false,upgrades))
    hold(b,20,{fire:true})
    assert.equal(b.phase,'disabled')
    assert.ok(proceed(b))
    assert.equal(b.pilot.hp,5)
    advance(b,{dash:true,fire:true},1/120)
    assert.equal(b.pilot.dashCD,1.45)
    assert.equal(b.pilot.cd,.22)
  }
})

test('defeat retries the current stage with a fresh hull or suit and no payout',()=>{
  for(const deck of [false,true]){
    const b=sortie(2,611,deck)
    hold(b,.5,{y:1})
    hold(b,80,{})
    assert.equal(b.phase,'defeat')
    assert.equal(b.pilot.hp,0)
    assert.equal(collect(b,{}),false)
    assert.equal(proceed(b),true)
    assert.deepEqual(b,sortie(2,611,deck))
  }
})

test('solid bulkheads and the unpowered gate cannot be crossed by dashing',()=>{
  const b=sortie(0,413,true)
  for(const wall of [...walls,gate]){
    b.pilot.x=wall.x-11
    b.pilot.y=110
    b.pilot.dashCD=0
    hold(b,.2,{x:1,dash:true})
    assert.ok(b.pilot.x<wall.x)
  }
  assert.equal(b.phase,'deck')
  assert.deepEqual(b.lit,[false,false])
  assert.equal(collect(b,{}),false)
})

test('players can win both stages by ordinary controls at phone and desktop frame rates',()=>{
  for(const fps of [15,30,60,90,120]){
    for(let r=0;r<4;r++){
      const b=sortie(r,413)
      const saves=[]
      const game=new Game(newGame(413),event=>{
        if(event==='save')saves.push(JSON.stringify(game.s))
      })
      assert.equal(collect(b,game),false)
      hold(b,20,{fire:true},fps)
      assert.equal(b.phase,'disabled')
      assert.ok(b.foes.every(o=>o.hp===0))
      assert.equal(collect(b,game),false)
      assert.ok(proceed(b))
      assert.equal(b.phase,'deck')
      assert.equal(proceed(b),false)
      const path=[[0,-1,.6],[1,0,1.65],[0,1,1.1],[1,0,1.8],[0,-1,.5]]
      for(const [x,y,t] of path)hold(b,t,{x,y,fire:true},fps)
      assert.equal(b.phase,'treasure')
      assert.deepEqual(b.lit,[true,true])
      assert.equal(saves.length,0)
      const before=game.s.bag.coin
      assert.equal(collect(b,game),true)
      hold(b,2,{fire:true,x:-1},fps)
      assert.equal(proceed(b),false)
      assert.equal(collect(b,game),false)
      assert.equal(saves.length,1)
      const saved=JSON.parse(saves[0])
      assert.equal(saved.bag.coin-before,34+r*5)
      assert.equal(saved.money.darkMatter,1)
      assert.equal(saved.hp,50)
    }
  }
})

test('pirates, the boarding route and treasury have distinct illustrated wiki pages',()=>{
  const pages=flightPages()
  assert.equal(new Set(pages.map(page=>page.id)).size,pages.length)
  assert.ok(pages.every(page=>page.art[1] && page.description && page.source))
  const pirate=pages.find(page=>page.id==='flight-pirate')
  assert.equal(pirate.stats['Flagship HP'],sortie(0).foes[2].hp)
  assert.equal(pages.find(page=>page.id==='flight-drone').stats.HP,sortie(0,413,true).foes[0].hp)
  for(const image of ['corsair','raider','comet','drone']){
    assert.ok(pages.some(page=>page.art[0]==='entity'&&page.art[1]===image))
  }
  assert.equal(pages.find(page=>page.category==='Treasures').stats['Dark Matter'],1)
})
