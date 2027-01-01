import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {monsters,region} from '../public/world.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {frontierPacks,habitat,populateEcology,seams,speciesHP} from '../public/frontier-ecology.js'
import {surveySpecies} from '../public/wildlife.js'
import {byId} from '../public/catalogue.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {refreshHunt} from '../public/respawn.js'

function visit(i){
  const s=newGame(planetSeed(413,i))
  return new Game(Object.assign(s,{frontier:i,r:surveys[i].palette}))
}
const live=z=>z.objects.filter(o=>!o.gone&&monsters.includes(o.kind))
const reload=g=>new Game(structuredClone(g.s))

test('each survey habitat has a distinct local specialist with a matching map preview, save and bestiary',()=>{
  const found=new Set()
  for(const [i,profiles] of surveySpecies.entries()){
    const g=visit(i),s=g.s,seen=new Set()
    const snapshot=z=>live(z).map(o=>[o.id,o.native.id,o.max])
    for(let x=-16;x<=16;x++)for(let y=-16;y<=16;y++){
      const z=region(s.seed,s.r,x,y,i)
      if(z.type!==z.biome||Math.hypot(x,y)<8||seen.has(z.biome))continue
      const expected=profiles[z.biome]
      assert.ok(expected,i+' · '+z.biome)
      const pack=habitat(z),area=g.at(x,y)
      const resident=live(area).find(o=>o.native?.id===expected.id)
      if(!resident)continue
      seen.add(z.biome)
      assert.ok(pack.includes(resident.native))
      assert.equal(resident.max,speciesHP(z,resident.native))
      assert.equal(resident.native.world,4+i)
      assert.equal(resident.native.biome,z.biome)
      assert.equal(byId.get('creature-'+expected.id).name,expected.name)
      assert.ok(byId.get('space-survey-'+i).refs.Wildlife.some(([,id])=>id==='creature-'+expected.id))
      if(frontierPacks[i][0].faction){
        const factions=live(area).map(o=>o.native.faction)
        assert.ok(factions.includes(1)&&factions.includes(2))
      }
      assert.ok(!found.has(expected.name),expected.name)
      found.add(expected.name)
      const before=snapshot(area)
      g.mark(resident)
      assert.deepEqual(snapshot(reload(g).at(x,y)),before.filter(([id])=>id!==resident.id))
    }
    assert.deepEqual(seen,new Set(Object.keys(profiles)),surveys[i].type)
  }
  assert.equal(found.size,50)
})

test('forest roamers stalk at close range, open ground favors sight, and remote patrols grow tougher',()=>{
  const regionAt=(biome,i)=>({i,j:0,r:0,frontier:5,biome,type:biome,continent:true})
  const forest=habitat(regionAt('forest',9))[0],field=habitat(regionAt('meadow',9))[0]
  assert.equal(forest.world,field.world)
  assert.ok(forest.sight<field.sight&&forest.pace>field.pace)
  assert.notEqual(forest.color,field.color)
  const health=i=>{
    const z=regionAt('forest',i)
    return speciesHP(z,habitat(z).find(e=>e.biome==='forest'))
  }
  assert.ok(health(8)<health(26)&&health(26)<health(42))
  assert.equal(health(120),health(1000))
  for(const type of ['campsite','waystone','garrison','abbey','city','borough','hamlet']){
    assert.deepEqual(habitat({...regionAt('forest',28),type}),[])
  }
})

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
  const profiles=[...frontierPacks.flat(),...surveySpecies.flatMap(Object.values),...Object.values(seams)]
  for(const native of profiles){
    const image=frontierSprite(native)
    assert.ok(image.pixels.length>40)
    sprites.add(JSON.stringify(image.pixels))
    assert.notDeepEqual(frontierSprite(native,1,1,'windup').pixels,image.pixels)
  }
  assert.equal(sprites.size,profiles.length)
})
