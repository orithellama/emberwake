import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {roam} from '../public/town.js'
import {steer} from '../public/enemies.js'

function lane(...objects){
  const game=new Game(newGame(413))
  game.zone.objects=objects
  Object.assign(game.s,{x:0,y:-42})
  return game
}

test('the outer boards of fences and produce beds block walking in a generated farm',()=>{
  const g=new Game(newGame(413)),[i,j]=g.goals.village
  g.jump(i+1,j,0,0)
  assert.equal(g.zone.type,'fields')
  for(const [kind,lift] of [['garden',9],['fence',5]]){
    const o=g.zone.objects.find(o=>!o.gone&&o.kind===kind)
    assert.ok(o)
    for(const side of [-1,1]){
      const x=o.x+side*19
      Object.assign(g.s,{x,y:o.y+7})
      g.move(x,o.y-lift,true)
      assert.equal(g.s.y,o.y+7,kind)
      // Check the board itself was responsible, not the bank or another bed.
      o.gone=true
      g.move(x,o.y-lift,true)
      assert.equal(g.s.y,o.y-lift,kind)
      o.gone=false
    }
  }
})

test('solid props stop a stride at the base but walking behind them remains possible',()=>{
  const g=lane()
  for(const kind of ['crates','hay','wagon','bench','flowers','banner','log','bush',
    'rock','ore','tree','stump','fire','chest','cactus','lantern','inn','shroom','flower']){
    const x=kind==='banner'?-6:0
    const prop={kind,x:0,y:0}
    g.zone.objects=[prop]
    Object.assign(g.s,{x,y:22})
    g.move(x,-2,true)
    assert.equal(g.s.y,22,kind)
    Object.assign(g.s,{x:-50,y:-40})
    g.move(50,-40,true)
    assert.equal(g.s.x,50,kind)
  }
  for(const type of ['tent','rack','bench','chest']){
    g.zone.objects=[{kind:'camp',camp:{type},x:0,y:0}]
    Object.assign(g.s,{x:0,y:22})
    g.move(0,-3,true)
    assert.equal(g.s.y,22,type)
  }
})

test('the two supports stop movement while the center of the gate stays open',()=>{
  const g=lane({kind:'gate',x:0,y:0})
  for(const x of [-28,28,0]){
    Object.assign(g.s,{x,y:-22})
    g.move(x,17,true)
    assert.equal(g.s.y,x===0?17:-22)
  }
})

test('a low frame rate dodge cannot cross a fence between frames, and a trapped save can back out',()=>{
  function dash(gone){
    const g=lane({kind:'fence',x:0,y:0,gone})
    g.s.y=-13
    g.face=[0,1]
    g.dodge()
    g.tick(.08)
    return g
  }
  assert.ok(dash(true).s.y>1)
  const g=dash(false)
  assert.equal(g.s.y,-13)
  g.s.y=-8
  g.move(0,-6,true)
  assert.equal(g.s.y,-8)
  g.move(0,-12,true)
  assert.equal(g.s.y,-12)
})

test('tapping the far side walks around a fence or straight through a gate',()=>{
  for(const kind of ['fence','gate']){
    const g=lane({kind,x:0,y:0})
    const target={x:0,y:38}
    assert.ok(pointTo(g,target))
    let sideways=0
    for(let i=0;i<180&&hasPath(g);i++){
      g.tick(1/30,...follow(g,1/30))
      sideways=Math.max(sideways,Math.abs(g.s.x))
      if(kind==='fence'&&Math.abs(g.s.y+5)<3)assert.ok(Math.abs(g.s.x)>23)
    }
    assert.equal(hasPath(g),false)
    assert.ok(Math.hypot(g.s.x,g.s.y-target.y)<4)
    assert.ok(kind==='fence'?sideways>=25:sideways<1)
  }
})

test('villagers detour around farm fences on their way to work',()=>{
  const worker={kind:'villager',x:0,y:-50,resident:1}
  const g=lane(worker,{kind:'fire',x:0,y:48},{kind:'fence',x:0,y:0})
  g.s.x=-100
  let passed=false
  for(let i=0;i<300;i++){
    g.time+=.05
    roam(g,worker,.05)
    if(Math.abs(worker.y+5)<3){
      assert.ok(Math.abs(worker.x)>23)
      passed=true
    }
  }
  assert.ok(passed&&worker.y>48)
})

test('fences stop a charging ground enemy but leave flying enemies airborne',()=>{
  for(const kind of ['slime','demon','bat']){
    const foe={kind,x:0,y:-28,state:'rush',aim:{x:0,y:1},until:1,duration:1}
    const g=lane(foe,{kind:'fence',x:0,y:0})
    g.s.y=38
    for(let i=0;i<24&&foe.state==='rush';i++){
      g.time+=1/60
      steer(g,foe,1/60)
    }
    if(kind==='bat')assert.ok(foe.y>0)
    else{
      assert.ok(foe.y< -11)
      assert.equal(foe.state,'wait')
    }
  }
})
