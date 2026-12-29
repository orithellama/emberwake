import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { pointTo, follow, cancelPath, hasPath, overlayTarget } from '../public/path.js'
import { fish } from '../public/fishing.js'
import { wildlifeNear, mixBait } from '../public/companions.js'
import { distance, W } from '../public/world.js'
import { surfaceAt } from '../public/art/terrain.js'
import { terrainBlock } from '../public/art/continents.js'

function voyage(){
  const game=new Game(newGame(413))
  game.zone.objects=[]
  return game
}

function advance(game,n=1000,check=()=>{}){
  for(let i=0;i<n&&hasPath(game);i++){
    const [x,y]=follow(game,1/30)
    assert.ok(!x&&!y||Math.abs(Math.hypot(x,y)-1)<1e-6)
    game.move(game.s.x+3*x,game.s.y)
    game.move(game.s.x,game.s.y+3*y)
    game.time+=1/30
    game.cd=Math.max(0,game.cd-1/30)
    check()
  }
}

test('a blank tap walks around a solid row, manual cancellation clears its transient route',()=>{
  const game=voyage()
  const wall=Array.from({length:5},(_,i)=>({x:57,y:-80+i*22,kind:'forge'}))
  game.zone.objects=wall
  const target={x:121,y:-42}
  assert.ok(pointTo(game,target))
  assert.equal(hasPath(game),true)
  advance(game,4)
  cancelPath(game)
  assert.deepEqual(follow(game,1/30),[0,0])
  pointTo(game,target)
  advance(game,500,()=>{
    for(const o of wall)assert.ok(Math.hypot(game.s.x-o.x,(game.s.y-o.y+9.9)*1.6)>=33)
  })
  assert.ok(distance(game.s,target)<4)
  assert.equal(hasPath(game),false)
})

test('walking off the graded road clears the former cliff pinch at low and variable frame rates',()=>{
  // World 106 has a narrow ledge below the road. A diagonal step of more
  // than one pixel used to wedge the player at (157, -203) indefinitely.
  const goal={x:133,y:-179}
  for(const seam of [false,true])for(const fps of [[20],[30],[60],[120],[20,60,45,24,30]]){
    const game=new Game(newGame(106))
    game.jump(-1,seam?-2:-1,122,seam?218:-218)
    const cell=game.at(-1,-1)
    assert.equal(terrainBlock(cell,159,-203),'')
    assert.ok(pointTo(game,goal,null,cell))
    for(let frame=0;frame<480&&hasPath(game);frame++){
      const dt=1/fps[frame%fps.length]
      game.hurt=2
      game.tick(dt,...follow(game,dt))
      assert.equal(terrainBlock(game.zone,game.s.x,game.s.y),'')
    }
    assert.equal(hasPath(game),false)
    assert.equal(game.zone,cell)
    assert.ok(distance(game.s,goal)<4,'seam='+seam+', fps='+fps)
  }
})

test('an adjacent-cell target stays in the clicked cell across a streaming edge',()=>{
  const game=voyage()
  const cell=game.at(1,0)
  const o={kind:'tree',x:-W/2+15,y:-42,hardness:4,cuts:0,id:'seam-tree'}
  cell.objects=[o]
  let times=0
  const use=game.use.bind(game)
  game.use=selected=>{
    assert.equal(selected,o)
    assert.equal(game.zone,cell)
    use(selected)
    times++
  }
  pointTo(game,o,o,cell)
  advance(game)
  assert.equal(o.kind,'stump')
  assert.equal(times,4)
  assert.equal(game.s.bag.wood,1)
  assert.equal(hasPath(game),false)
})

test('the intended ore vein is mined to completion even beside a closer resource',()=>{
  const game=voyage()
  const veins=[30,46].map((x,i)=>({kind:'ore',id:'ore'+i,x,y:-42,cuts:0,hardness:3}))
  game.zone.objects=veins
  pointTo(game,veins[1],veins[1])
  advance(game)
  assert.equal(veins[0].cuts,0)
  assert.equal(veins[1].cuts,3)
  assert.equal(veins[1].gone,true)
})

test('routes approach doors from the front and living residents just once',()=>{
  const game=voyage()
  const inn={kind:'inn',x:0,y:60,doorway:true}
  const resident={kind:'villager',x:20,y:25}
  game.zone.objects=[inn,resident]
  const spoken=[]
  game.use=o=>spoken.push(o)
  pointTo(game,inn,inn)
  advance(game)
  assert.ok(game.s.y>=inn.y-10&&distance(game.s,inn)<45)
  pointTo(game,resident,resident)
  advance(game)
  assert.deepEqual(spoken,[inn,resident])
})

test('moving foes are tracked until dead and a ranged weapon stops at firing distance',()=>{
  const game=voyage(),foe={kind:'slime',x:204,y:30,hp:3}
  game.zone.objects=[foe]
  game.s.style='gun'
  const distances=[]
  game.attack=o=>{
    assert.equal(o,foe)
    distances.push(distance(game.s,o))
    o.gone=!--o.hp
    game.cd=.2
  }
  pointTo(game,foe,foe)
  advance(game,200,()=>foe.y-=.8)
  assert.ok(foe.gone)
  assert.equal(distances.length,3)
  assert.ok(distances.every(d=>d<163&&d>139))
  assert.equal(hasPath(game),false)
})

test('a nearer enemy does not intercept an attack aimed at another sprite',()=>{
  const game=voyage()
  const near={id:'decoy',kind:'slime',x:1,y:-42,hp:30}
  const foe={id:'target',kind:'slime',x:25,y:-42,hp:1}
  game.zone.objects=[near,foe]
  pointTo(game,foe,foe)
  advance(game,20)
  assert.ok(foe.gone)
  assert.equal(near.hp,30)
  assert.equal(game.s.kills,1)
  assert.equal(hasPath(game),false)
})

test('tap to cast stops immediately when a moving foe crosses into the outer pixel of spell range',()=>{
  const game=voyage(),s=game.s
  s.style='staff'
  const foe={id:'target',kind:'slime',x:s.x+135,y:s.y,hp:300}
  game.zone.objects=[foe]
  pointTo(game,foe,foe)
  assert.notDeepEqual(follow(game,1/30),[0,0])
  foe.x=s.x+132.5
  assert.deepEqual(follow(game,1/30),[0,0])
  assert.ok(game.fx.some(f=>f.shot?.art.school==='arc'&&f.to===foe))
})

test('pointing at water casts once at that exact spot, and changing areas cancels stale targets',()=>{
  const game=voyage(),z=game.zone
  let water=null
  for(let y=-130;y<130&&!water;y+=5)for(let x=-190;x<190;x+=5){
    if(surfaceAt(x,y,z.seed,z.r,z.inside,true,z)==='water'){
      water={x,y};break
    }
  }
  assert.ok(water)
  pointTo(game,water)
  advance(game)
  const lines=game.s.fishing.lines
  assert.equal(lines.length,1)
  assert.deepEqual([lines[0].tx,lines[0].ty],[water.x,water.y])
  pointTo(game,water)
  game.jump(0,0,0,0,'cabin')
  assert.deepEqual(follow(game,1/30),[0,0])
  assert.equal(lines.length,1)
})

function onBank(){
  const game=voyage()
  Object.assign(game.s,{x:50,y:7})
  assert.ok(fish(game,{x:60,y:50}))
  Object.assign(game.s,{x:-45,y:-42})
  return game
}

test('a pole or ready marker on dry land picks up a catch and does not cast another line',()=>{
  const game=onBank(),f=game.s.fishing,l=f.lines[0],z=game.zone
  l.remaining=0
  assert.notEqual(surfaceAt(l.x,l.y,z.seed,z.r,z.inside,true,z),'water')
  for(const [x,y] of [[l.x,l.y],[l.x+6,l.y-18],[l.x,l.y-26]]){
    const target=overlayTarget(game,{x,y})
    assert.ok(target)
    assert.equal(target[1].line,l)
    assert.equal(target[2],z)
  }
  pointTo(game,...overlayTarget(game,{x:l.x,y:l.y-26}))
  advance(game)
  assert.equal(f.lines.length,0)
  assert.equal(f.casts,1)
  assert.equal(f.held.reduce((n,value)=>n+value,0),1)
  assert.equal(overlayTarget(game,{x:l.x,y:l.y}),null)
})

test('a bobber checks a waiting line without consuming bait, then collects at the float',()=>{
  const game=onBank(),f=game.s.fishing,l=f.lines[0]
  const tap=()=>pointTo(game,...overlayTarget(game,{x:l.tx,y:l.ty}))
  f.bait='shroom'
  const stock=game.s.bag.shroom
  tap();advance(game)
  assert.equal(f.casts,1)
  assert.equal(game.s.bag.shroom,stock)
  assert.ok(Math.hypot(game.s.x-l.tx,game.s.y-l.ty)<24)
  tap();l.remaining=0;advance(game)
  assert.equal(f.lines.length,0)
  assert.equal(f.casts,1)
})

test('a click on wildlife tracks the moving animal and offers its normal recruitment dialogue once',()=>{
  const game=voyage(),dialogs=[]
  game.jump(-5,-1,0,0)
  game.train('hunting',48)
  game.dialog=(title,body,options)=>dialogs.push(options)
  game.s.bag.flower=2
  assert.ok(mixBait(game))
  assert.ok(mixBait(game))
  const w=wildlifeNear(game)
  assert.equal(w?.kind,'fox')
  const pet=overlayTarget(game,{x:w.x,y:w.y-10})
  assert.ok(pet)
  assert.ok(overlayTarget(game,{x:w.x,y:w.y-24}))
  pointTo(game,...pet)
  advance(game)
  assert.equal(dialogs.length,1)
  assert.ok(distance(game.s,wildlifeNear(game))<24)
  dialogs[0].find(([name])=>name==='Offer bait')[1]()
  assert.equal(game.s.companions.active,'fox')
  assert.equal(overlayTarget(game,w),null)
  assert.equal(hasPath(game),false)
})
