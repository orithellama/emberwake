import test from 'node:test'
import assert from 'node:assert/strict'
import {cliffColors,cliffInk} from '../public/art/cliffs.js'
import {terrainBlock} from '../public/art/continents.js'
import {walkable} from '../public/art/terrain.js'
import {Game,newGame} from '../public/game.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {distance} from '../public/world.js'
import {placeCamp} from '../public/build.js'
import {buildEstate} from '../public/homestead.js'
import {buyDeed,trainCamper} from './estate-fixtures.js'

function pixel({height,back=height,middle=back,kind=1,x=4,y=0,path=28},flag=0){
  const a={height},g={height:middle}
  return cliffInk(413,x,y,kind,height,back,path,.2,.05,a,a,a,a,0,0,g,g,flag)
}

test('flat plateaus keep their soil while successive stone faces get biome-specific caps',()=>{
  assert.equal(pixel({height:-.42}),-1)
  assert.equal(pixel({height:.14}),-1)
  assert.equal(pixel({height:.37}),-1)
  for(const height of [.012,.252,.492]){
    const grass=pixel({height}),snow=pixel({height,kind:7})
    assert.ok(grass>=216&&grass<224)
    assert.ok(snow>=232&&snow<240)
  }
})

test('each road stair has separate riser, tread, edge and highlight pixels',()=>{
  const drop={height:-.084,back:.098,path:-6}
  const stair=Array.from({length:5},(_,i)=>pixel({...drop,y:i-7}))
  assert.equal(new Set(stair).size,5)
  assert.ok(stair.every(ink=>ink>=208&&ink<216))
  assert.notEqual(pixel({...drop,path:-1}),pixel(drop))
  assert.equal(pixel({height:.14,path:-6}),-1)
})

test('small outcrops stay attached to their intermediate ledge even between two lower samples',()=>{
  const dip={height:-.093,back:-.045}
  assert.equal(pixel(dip),-1)
  assert.ok(pixel({...dip,middle:.13})>=144)
})

test('hand-painted cliff textures stay inside the reserved palette across negative coordinates',()=>{
  const palette=cliffColors.flatMap(row=>row.split(' '))
  assert.equal(palette.length,104)
  assert.ok(palette.every(hex=>/^[0-9a-f]{6}$/.test(hex)))
  for(let kind=0;kind<8;kind++){
    const colors=new Set()
    for(let x=-45;x<0;x++)for(let y=-30;y<0;y++){
      const ink=pixel({kind,height:-.11,back:.1,x,y})
      assert.ok(Number.isInteger(ink)&&ink>=144&&ink<144+palette.length)
      colors.add(ink)
    }
    assert.ok(colors.size>=5)
  }
})

test('only the tall projected face blocks walking, including under rock shelves and hanging roots',()=>{
  const flag=1<<23,drop={height:-.084,back:.098}
  for(let x=-32;x<32;x++){
    for(const ledge of [drop,{height:-.015,back:.18}]){
      assert.equal(pixel({...ledge,x},flag),flag|pixel({...ledge,x}))
    }
  }
  for(const ground of [
    {...drop,path:-5}, // steps
    {height:.011}, // plateau rim
    {height:-.01,back:.008}, // shallow slope
    {height:-.09,back:-.013} // shadow at the foot
  ])assert.equal(pixel(ground,flag),pixel(ground))
})

test('feet and dodges stop at a painted drop, while a tap routes around the edge',()=>{
  const g=new Game(newGame(413))
  g.jump(1,2,160,-3)
  const z=g.zone,goal={x:160,y:26}
  z.objects=[]
  assert.ok(walkable(160,-3,z.seed,'',z))
  assert.equal(terrainBlock(z,160,6),'cliff')
  assert.ok(!walkable(160,6,z.seed,'',z))
  assert.ok(walkable(160,15,z.seed,'',z))
  g.face=[0,1]
  g.dodge()
  g.tick(.08)
  assert.equal(g.s.y,-3)
  assert.equal(g.barrier,'cliff')
  assert.ok(!g.blocked({id:'fire',cost:{}}))
  g.jump(1,2,160,15)
  g.move(160,-3,true)
  assert.equal(g.s.y,15)
  assert.match(g.blocked({id:'fire',cost:{}}),/level ground/)
  g.jump(1,2,160,-20)
  assert.equal(pointTo(g,{x:160,y:6}),false)
  assert.equal(hasPath(g),false)
  assert.ok(g.barrier==='cliff'&&g.blockedUntil>g.time)
  assert.ok(pointTo(g,goal))
  let detour=false
  for(let n=0;n<150&&hasPath(g);n++){
    const [dx,dy]=follow(g,1/30)
    g.tick(1/30,dx,dy)
    assert.ok(walkable(g.s.x,g.s.y,z.seed,'',z))
    if(Math.abs(g.s.x-160)>10)detour=true
  }
  assert.ok(detour&&distance(g.s,goal)<4)
})

test('a save on a new cliff recovers the courier and stocked chest only once',()=>{
  const s=newGame(413),loc={i:1,j:2,r:0,x:160,y:6}
  Object.assign(s,loc,{level:13})
  s.outposts=[{...loc,type:'chest',stash:{ore:7}}]
  const g=new Game(s)
  assert.equal(s.level,13)
  assert.equal(s.outposts[0].stash.ore,7)
  for(const p of [s,s.outposts[0]])assert.equal(terrainBlock(g.zone,p.x,p.y),'')
  const restored=new Game(structuredClone(s))
  assert.deepEqual(restored.s.outposts,s.outposts)
  assert.deepEqual([restored.s.x,restored.s.y],[s.x,s.y])
})

test('a tap cannot cut a diagonal corner or skip a narrow opening between ledges',()=>{
  for(const [seed,r,i,j,x,y,end] of [[1515,2,-3,-3,56,49,93],[1501,0,-6,-3,-76,97,141]]){
    const g=new Game(newGame(seed)),goal={x,y:end}
    g.jump(i,j,x,y,'',r)
    assert.ok(pointTo(g,goal))
    for(let n=0;n<360&&hasPath(g);n++){
      const [dx,dy]=follow(g,1/60)
      g.hurt=2
      g.tick(1/60,dx,dy)
      assert.equal(terrainBlock(g.zone,g.s.x,g.s.y),'')
    }
    assert.ok(distance(g.s,goal)<4)
  }
})

test('new camps and homes avoid steep faces while old home foundations stay level',()=>{
  const s=newGame(413)
  Object.assign(s,{i:28,j:26,x:132,y:112})
  Object.assign(s.bag,{wood:30,ore:9,flower:5})
  const g=new Game(s)
  g.zone.objects=[]
  trainCamper(g)
  buyDeed(g)
  const before={...s.bag}
  assert.match(placeCamp(g,'tent',132,80),/level/)
  assert.deepEqual(s.bag,before)
  assert.equal(buildEstate(g,'house'),'')
  const plot=s.estates[0].plots[0]
  assert.notDeepEqual([plot.x,plot.y],[132,80])
  assert.equal(terrainBlock(g.zone,s.respawn.x,s.respawn.y),'')

  const old=newGame(413)
  Object.assign(old,{i:1,j:2,x:160,y:38})
  const prior={kind:'house',x:160,y:6,last:350}
  old.estates={0:{i:1,j:2,plots:[prior]}}
  const restored=new Game(old)
  assert.deepEqual(restored.s.estates[0].plots,[prior])
  assert.equal(terrainBlock(restored.zone,160,6),'')
})
