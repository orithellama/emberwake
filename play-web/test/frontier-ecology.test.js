import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {monsters} from '../public/world.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {frontierPacks,populateEcology,seams} from '../public/frontier-ecology.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {refreshHunt} from '../public/respawn.js'

function visit(i){
  const s=newGame(planetSeed(413,i))
  return new Game(Object.assign(s,{frontier:i,r:surveys[i].palette}))
}
const live=z=>z.objects.filter(o=>!o.gone&&monsters.includes(o.kind))
const reload=g=>new Game(structuredClone(g.s))

test('every survey world has its own local enemies and safe landing and settlement',()=>{
  const names=new Set()
  const home=new Game(newGame(413))
  assert.ok(home.at(1,1).objects.every(o=>!o.native))
  for(const [i,pack] of frontierPacks.entries()){
    const game=visit(i)
    assert.equal(live(game.zone).length,0)
    assert.equal(live(game.at(...game.goals.city)).length,0)
    const area=game.at(...game.goals.cave,'cave')
    const enemies=live(area)
    assert.ok(enemies.length>=2)
    assert.deepEqual(new Set(enemies.map(e=>e.native)),new Set(pack))
    for(const enemy of enemies){
      assert.equal(enemy.hp,enemy.max)
      assert.ok(enemy.hp>=enemy.native.hp)
      names.add(enemy.native.name)
    }
    const before=enemies.map(e=>[e.id,e.native.name,e.hp])
    game.mark(enemies[0])
    const next=reload(game).at(...game.goals.cave,'cave')
    assert.deepEqual(live(next).map(e=>[e.id,e.native.name,e.hp]),before.slice(1))
  }
  assert.equal(names.size,2*surveys.length)
})

test('ore-rich worlds save partial pick strikes, grant local yields once and preserve depleted veins',()=>{
  for(const [index,seam] of Object.entries(seams)){
    const g=visit(Number(index))
    const o=g.zone.objects.find(o=>!o.gone&&o.native===seam)
    assert.equal(o.kind,'ore')
    for(let j=0;j<3;j++){g.cd=0;g.gather(o)}
    const saved=reload(g),vein=saved.zone.objects.find(e=>e.id===o.id)
    assert.equal(vein.cuts,3)
    assert.equal(vein.hardness,4)
    assert.equal(saved.s.bag.ore,0)
    saved.gather(vein)
    assert.equal(saved.s.bag.ore,0)
    assert.equal(saved.s.bag['raw'+(4+saved.s.frontier)+'ore'],seam.yield)
    assert.equal(seam.mineral,saved.itemName('raw'+(4+saved.s.frontier)+'ore'))
    const again=reload(saved)
    const spent=again.zone.objects.find(e=>e.id===o.id)
    assert.ok(spent.gone)
    again.s.x=spent.x>0?-110:110
    refreshHunt(again,239)
    assert.ok(spent.gone)
    refreshHunt(again,1)
    assert.equal(spent.gone,false)
    assert.deepEqual([spent.x,spent.y,spent.cuts,spent.native],[o.x,o.y,0,seam])
  }
})

test('all three war fronts trade real shots and remove casualties without paying a spectator',()=>{
  for(const index of [2,11,13]){
    const g=visit(index),z=g.zone
    z.type='meadow'
    z.objects=[-46,46].map((x,i)=>({kind:'thornling',x,y:0,homeX:x,homeY:0,id:'patrol'+i,phase:0}))
    populateEcology(g,z)
    const before=g.s.bag.coin
    Object.assign(g.s,{x:0,y:-145})
    let shots=0
    for(let f=0;f<1800&&live(z).length===2;f++){
      g.tick(1/60)
      if(g.fx.some(f=>f.bolt))shots++
    }
    assert.ok(shots>0)
    const fallen=z.objects.find(o=>o.gone&&o.native?.faction)
    assert.ok(fallen&&fallen.hp<=0)
    assert.ok(g.s.changes[fallen.id])
    assert.equal(g.s.kills,0)
    assert.equal(g.s.bag.coin,before)
  }
})

test('enemy and deposit art produce visible, distinct frames without requiring a GPU',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={pixels:[]}
    canvas.getContext=()=>({fillRect(x,y){canvas.pixels.push([x,y,this.fillStyle])}})
    return canvas
  }}
  const sprites=new Set()
  for(const native of [...frontierPacks.flat(),...Object.values(seams)]){
    const image=frontierSprite(native)
    assert.ok(image.pixels.length>40)
    sprites.add(JSON.stringify(image.pixels))
    assert.notDeepEqual(frontierSprite(native,1,1,'windup').pixels,image.pixels)
  }
  assert.equal(sprites.size,frontierPacks.flat().length+Object.keys(seams).length)
})
