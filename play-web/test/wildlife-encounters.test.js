import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {enemyFX} from '../public/art/battle.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {wildlife} from '../public/wildlife.js'
import {habitat,populateEcology,lairs,lairAt,speciesHP} from '../public/frontier-ecology.js'
import {champions} from '../public/lairs.js'
import {region,monsters} from '../public/world.js'
import {byId} from '../public/catalogue.js'
import {ridingSprite} from '../public/companions.js'
import {biomeSprite} from '../public/art/biome-sprites.js'
import {spriteSize} from '../public/art/footprints.js'
import {actor} from '../public/art/actors.js'

const species=wildlife.flat()
test('all campaign species have real homes in streamed regions, safe town routes and matching field notes',()=>{
  const ids=new Set()
  for(let r=0;r<4;r++){
    const g=new Game(Object.assign(newGame(413),{r}))
    for(const [i,j] of [[0,0],g.goals.city,g.goals.village]){
      assert.deepEqual(habitat(g.at(i,j)),[])
      assert.ok(g.at(i,j).objects.every(o=>!o.native))
    }
    if(!r)for(const [i,j] of [[1,1],[-1,0],[0,2]])assert.deepEqual(habitat(g.at(i,j)),[])
    for(let i=-25;i<=25;i++)for(let j=-25;j<=25;j++){
      const pack=habitat(region(g.s.seed,r,i,j))
      if(pack[0]?.lair||pack.every(e=>ids.has(e.id)))continue
      for(const o of g.at(i,j).objects){
        if(!o.native||o.gone)continue
        const e=o.native
        assert.ok(pack.includes(e))
        assert.ok(o.hp>=e.hp&&o.hp===o.max)
        assert.ok(monsters.includes(o.kind))
        const guide=byId.get('creature-'+e.id)
        assert.equal(guide.name,e.name)
        assert.equal(guide.stats.Hit,(e.skin??e).damage)
        assert.equal(guide.stats.Attack,e.attack)
        // A coastal region can also host the separate shoreline pack.
        if(!e.shore)ids.add(e.id)
      }
    }
  }
  assert.equal(ids.size,species.length)
})

test('monsters scale with remoteness and depth without replacing guardians or disturbing save IDs',()=>{
  function create(i,depth){
    const z={type:'cave',r:0,seed:13,i,j:2,depth,objects:[
      {kind:'bat',id:'A',gone:true},{kind:'guardian',boss:true,id:'B'},{kind:'bat',id:'C'}
    ]}
    populateEcology({s:{}},z)
    assert.deepEqual(z.objects.map(o=>o.id),['A','B','C'])
    assert.ok(z.objects[0].gone)
    assert.equal(z.objects[1].kind,'guardian')
    return z.objects[2]
  }
  const base=create(3,0),far=create(29,0),deep=create(29,3)
  assert.equal(base.native,deep.native.skin)
  assert.ok(deep.native.damage>base.native.damage)
  assert.equal(deep.native,far.native)
  assert.ok(base.hp<far.hp&&far.hp<deep.hp)
  const g=new Game(newGame(413))
  g.jump(...g.goals.cave,0,85,'cave')
  const snapshot=game=>game.zone.objects.filter(e=>e.native).map(e=>[e.id,e.native.id,e.max])
  const before=snapshot(g)
  g.mark(g.zone.objects.find(o=>o.native))
  const next=new Game(structuredClone(g.s))
  assert.deepEqual(snapshot(next),before)
  assert.ok(next.zone.objects.find(o=>o.native).gone)
})

test('each realm has four remote lairs, escalating veteran guards and permanent guardian saves',()=>{
  const ids=new Set()
  for(let r=0;r<4;r++){
    const g=new Game(Object.assign(newGame(413),{r})),list=lairs(g.s.seed,r)
    assert.equal(list.length,4)
    for(const [index,l] of list.entries()){
      const z=g.at(l.i,l.j)
      assert.equal(lairAt(z).id,l.id)
      const boss=z.objects.find(o=>o.native?.lair)
      assert.equal(boss.hp,[2000,4000,6500,10000][index])
      assert.equal(boss.max,boss.hp)
      assert.equal(boss.id,l.id)
      const guards=z.objects.filter(o=>o.native?.veteran)
      assert.ok(guards.length)
      for(const o of guards)assert.equal(o.hp,speciesHP(z,o.native))
      g.mark(boss)
      assert.ok(g.s.changes[l.id])
      assert.ok(new Game(structuredClone(g.s)).at(l.i,l.j).objects.find(o=>o.id===l.id).gone)
      ids.add(boss.id)
    }
  }
  assert.equal(ids.size,16)
})

function duel(native){
  const game=new Game(newGame(413)),{s}=game
  s.level=20
  s.hp=game.max
  const e={id:'test',kind:native.kind,native,alert:10,hp:native.hp,max:native.hp,phase:0,x:s.x+32,y:s.y}
  game.zone.objects=[e]
  game.zone.type='forest'
  game.hurt=0
  game.tick(.01)
  return {game,e}
}
function advance(game,duration,fps=60){
  for(let n=0;n<Math.ceil(duration*fps);n++)game.tick(1/fps)
}
test('all local attacks warn and hit on a stationary target at both low and high frame rates',()=>{
  for(const e of [...species,...champions.flat()])for(const fps of [30,120]){
    const {game,e:foe}=duel(e),marks=[]
    assert.equal(foe.state,'windup',e.name)
    enemyFX((x,y)=>marks.push([x,y]),{o:foe,footX:foe.x,footY:foe.y},game.time+.1,1)
    assert.ok(marks.length&&marks.flat().every(Number.isFinite),e.name)
    if(e.cross)assert.equal(foe.aim.flanks.length,4)
    if(e.radial)assert.equal(foe.aim.rays.length,e.radial)
    advance(game,e.delay-.05,fps)
    assert.equal(game.s.hp,game.max)
    advance(game,.41,fps)
    assert.equal(game.s.hp,game.max-e.damage,e.name)
  }
})
test('a paired sting takes a new snapshot, then permits a second dodge',()=>{
  const {game,e}=duel(species.find(o=>o.id==='dune-scorpion'))
  game.s.y+=48
  advance(game,e.native.delay+.02)
  assert.ok(e.aim.second&&e.aim.y>0)
  game.s.y-=48
  advance(game,e.native.followUp+.05)
  assert.equal(game.s.hp,game.max)
  assert.equal(e.state,'wait')
})

test('distinct animated species, seated riders and biome art use cached pixel frames',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={pixels:[],layers:[]}
    canvas.getContext=()=>({fillRect(x,y,w,h){canvas.pixels.push([x,y,w,h,this.fillStyle])},
      drawImage(...args){canvas.layers.push(args)}})
    return canvas
  }}
  const skins=new Set()
  for(const e of species){
    const frame=frontierSprite(e)
    assert.ok(frame.pixels.length>140,e.name)
    assert.equal(frontierSprite(e),frame)
    assert.notDeepEqual(frontierSprite(e,4,1,'windup').pixels,frame.pixels)
    skins.add(JSON.stringify(frame.pixels))
  }
  assert.equal(skins.size,species.length)
  for(const kind of ['elk','drake']){
    const game={time:0,s:{gear:{blade:0},companions:{active:1,roster:[{id:1,kind}]}}}
    const result=ridingSprite(game,{},0,1,'walk:sword',(k,v,f,d,r,p)=>actor(k,v,f,d,p))
    const [[mount,,feet],[rider,,seat]]=result.layers
    assert.equal(mount.width,54)
    assert.ok(seat+rider.height<feet+mount.height-9)
    assert.ok(rider.pixels.length>90)
  }
  const tree={kind:'tree',v:2},[width,height]=spriteSize('tree',tree.v),original={width,height}
  for(const [r,biome] of [[0,'tundra'],[0,'rainforest'],[0,'elfwood'],[1,'obsidian']]){
    const frame=biomeSprite(original,tree,{r,biome})
    assert.ok(frame.pixels.length>300,biome)
    assert.deepEqual([frame.width,frame.height],[width,height])
    assert.equal(frame,biomeSprite(original,tree,{r,biome}))
  }
})
