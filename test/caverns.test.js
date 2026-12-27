import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {clearGallery,depthAt,pulse,tickCavern} from '../public/caverns.js'
import {surveys} from '../public/starfields.js'
import {cavePacks} from '../public/frontier-ecology.js'
import {occupiedBase} from '../public/obstacles.js'
import {walkable,surfaceAt} from '../public/art/terrain.js'
import {localCargo} from '../public/cargo.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {advanceBolts} from '../public/enemies.js'

const worlds=[0,1,2,3].map(r=>({r})).concat(surveys.map(({palette:r},frontier)=>({r,frontier})))
// Follow a 5 px walking mesh from the entry with every rock and ore
// deposit still in place. The player must be able to approach every goal.
function reachable(z){
  const cols=112,seen=new Uint8Array(112*88),queue=[56+61*cols]
  seen[queue[0]]=1
  for(let i=0;i<queue.length;i++){
    for(const d of [-1,1,-cols,cols]){
      const k=queue[i]+d
      if(seen[k])continue
      seen[k]=2
      const x=(k%cols-56)*5,y=(Math.floor(k/cols)-44)*5
      if(!walkable(x,y,z.seed,z.inside,z)||occupiedBase(z,x,y,1))continue
      queue.push(k);seen[k]=1
    }
  }
  for(const o of z.objects){
    if(o.gone||o.kind==='rock')continue
    assert.ok(depthAt(z.cavern,o.x,o.y)>3,z.cavern.name+' '+o.id+' off the floor')
    assert.ok(queue.some(k=>((k%cols-56)*5-o.x)**2+((Math.floor(k/cols)-44)*5-o.y)**2<28**2),
      z.cavern.name+' '+o.id+' unreachable '+o.kind)
  }
}
test('all 20 planets have connected cave, vault and five-floor layouts with a local specialist',()=>{
  const names=new Set()
  for(const [id,home] of worlds.entries()){
    const game=new Game({...newGame(413),...home})
    const layouts=new Set()
    for(const inside of ['cave','dungeon','deep1','deep2','deep3','deep4','deep5']){
      const z=game.at(...game.goals.cave,inside),c=z.cavern
      assert.equal(c.style.id,id)
      assert.ok(z.objects.some(o=>o.echo))
      assert.equal(surfaceAt(0,85,z.seed,z.r,inside,false,z),c.ground)
      if(inside!=='cave')assert.ok(z.objects.some(o=>o.native===cavePacks[id]))
      if(c.vault)assert.ok(z.objects.filter(o=>o.hp&&!o.boss).every(o=>Math.abs(o.x)>=145))
      assert.ok(depthAt(c,0,85)>8&&depthAt(c,0,-43)>8)
      reachable(z)
      names.add(c.name)
      // Compare the actual outline, ignoring subpixel noise in the field.
      layouts.add(c.field.map(d=>Number(d>=3)).join(''))
    }
    assert.equal(layouts.size,7)
  }
  assert.equal(names.size,20)
  assert.equal(new Set(cavePacks.map(n=>n.name)).size,20)
})
test('a crowded Mirror fen shelf still leaves space for picking the mushroom',()=>{
  const game=new Game({...newGame(104),r:3,frontier:7})
  reachable(game.at(...game.goals.cave,'deep2'))
})

test('a ranged tap routes around a gap before firing',()=>{
  const game=new Game(newGame(413))
  game.jump(...game.goals.cave,0,85,'dungeon')
  const {zone:z,s}=game,c=z.cavern
  const foe={kind:'bat',hp:6}
  s.style='gun'
  // Find two nearby points in different passages with a void in between.
  for(let y=20;y<=100&&!foe.x;y+=5)for(let x=50;x<130;x+=5){
    if(depthAt(c,x,y)>9&&!clearGallery(c,s.x,s.y,x,y)&&Math.hypot(x,y-85)<134){
      Object.assign(foe,{x,y});break
    }
  }
  assert.ok(foe.x)
  z.objects=[foe]
  game.attack=o=>{
    assert.equal(o,foe)
    assert.ok(clearGallery(c,s.x,s.y,o.x,o.y))
    o.gone=true
  }
  pointTo(game,foe,foe)
  for(let i=0;i<220&&hasPath(game);i++){
    const [dx,dy]=follow(game,1/30)
    game.move(s.x+dx*2,s.y,true);game.move(s.x,s.y+dy*2,true)
  }
  assert.ok(foe.gone)
})

test('a record pays local cargo once and survives reloading without shuffling the chamber',()=>{
  const g=new Game(newGame(211))
  g.jump(...g.goals.cave,0,85,'deep2')
  const o=g.zone.objects.find(o=>o.echo),{id}=localCargo(g.s),before=g.s.bag[id]
  g.move(o.x,o.y)
  g.use(o);g.use(o)
  assert.equal(g.s.bag[id],before+2)
  const next=new Game(structuredClone(g.s))
  assert.ok(next.zone.objects.find(e=>e.echo).gone)
  assert.deepEqual(next.zone.cavern.field,g.zone.cavern.field)
  assert.deepEqual(next.zone.objects.map(e=>[e.id,e.x,e.y]),g.zone.objects.map(e=>[e.id,e.x,e.y]))
  const restored=new Game({...structuredClone(g.s),x:270,y:210})
  assert.deepEqual([restored.s.x,restored.s.y],[0,85])
})
test('cave walls stop steps and incoming projectiles while vents only hit during eruption',()=>{
  const g=new Game(newGame(22))
  g.jump(...g.goals.dungeon,0,85,'dungeon')
  const c=g.zone.cavern,v=c.vents[0]
  assert.equal(clearGallery(c,0,85,260,85),false)
  g.move(260,85,true)
  assert.equal(g.s.x,0)
  const fx={bolt:true,x:0,y:76,dx:1,dy:0,life:2,speed:260}
  g.fx=[fx];advanceBolts(g,1)
  assert.equal(fx.life,0)
  const hp=g.s.hp
  g.s.x=v.x;g.s.y=v.y;g.hurt=0
  g.time=5-v.offset
  assert.equal(pulse(v,g.time),5)
  tickCavern(g)
  assert.equal(g.s.hp,hp)
  g.time+=.6
  tickCavern(g)
  assert.ok(g.s.hp<hp)
})
