import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {region,W,H,isThreat} from '../public/world.js'
import {shoreSpecies,shoreEnemy} from '../public/shore-life.js'
import {planetBounds,shoreZone} from '../public/planet-bounds.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {habitat,speciesHP} from '../public/frontier-ecology.js'
import {encounterSites} from '../public/encounter-land.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'
import {knownStack,takeLoot} from '../public/pack.js'
import {refreshHunt,huntDelay} from '../public/respawn.js'
import {byId} from '../public/catalogue.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {wildlife} from '../public/art/wildlife.js'
import {wikiArt} from '../public/wiki-art.js'
import {overworld} from '../online/overworld.js'

function visit(world){
  const frontier=world<4?undefined:world-4
  const r=world<4?world:surveys[frontier].palette
  return new Game({...newGame(world<4?413:planetSeed(413,frontier)),r,frontier})
}
const life=z=>z.objects.filter(o=>o.native?.shore&&!o.gone)
function beach(g,start,row,end){
  const {seed,r,frontier}=g.s
  for(const dy of [0,-1,1,-2,2])for(let i=start;i<=end;i++){
    const j=row+dy
    if(!shoreZone(region(seed,r,i,j,frontier)))continue
    const z=g.at(i,j)
    if(life(z).length===2)return z
  }
  assert.fail('Missing beach on '+g.w.name)
}

test('all twenty planets have local shore pairs on the mainland, offshore islands and raid islands',()=>{
  const names=new Set()
  for(let world=0;world<4+surveys.length;world++){
    const g=visit(world),{seed,r,frontier}=g.s
    const {half,islands,gullwake}=planetBounds(seed,r,frontier)
    const p=islands[0],raid=encounterSites(g.s).find(s=>s.kind==='island')
    assert.deepEqual(life(g.zone),[])
    assert.deepEqual(life(g.at(...g.goals.village)),[])
    const deep=g.at(Math.floor(half/W)-2,Math.floor(half/H)-2)
    assert.equal(deep.type,'sea')
    assert.deepEqual(habitat(deep),[])
    assert.deepEqual(deep.objects.filter(isThreat),[])
    if(gullwake)assert.deepEqual(habitat(g.at(gullwake.i,gullwake.j)),[])
    const worldPage=byId.get(world<4?'planet-'+world:'space-survey-'+frontier)
    const links=Object.values(worldPage.refs).flat()
    for(const z of [beach(g,Math.floor(half*.37/W),0,Math.ceil(half*.72/W)),
      beach(g,p.i,p.j,p.i+6),g.at(raid.i,raid.j)]){
      const pair=life(z)
      assert.equal(pair.length,2)
      assert.equal(pair[0].native.shape,'crab')
      for(const [slot,e] of pair.entries()){
        const {native}=e
        assert.equal(native,shoreSpecies[world][slot])
        assert.ok(isThreat(e)&&habitat(z).includes(native))
        assert.equal(e.hp,speciesHP(z,native))
        assert.equal(e.id,z.key+'#shore'+slot)
        assert.ok(!terrainBlock(z,e.x,e.y))
        assert.notEqual(landscape(z,e.x,e.y),'water')
        assert.ok(!occupiedBase(z,e.x,e.y,4))
        const page=byId.get('creature-'+native.id)
        assert.ok(links.some(([name,id])=>name===native.name&&id===page.id))
        assert.equal(page.stats.Drop,g.itemName(native.drop))
        assert.equal(page.stats.Attack,native.attack)
        names.add(native.name)
      }
    }
  }
  assert.equal(names.size,40)
})

test('ore and fish drop once on the ground, survive reload and leave the raid crew untouched',()=>{
  for(const world of [0,4,19]){
    const g=visit(world),isle=encounterSites(g.s).find(p=>p.kind==='island')
    g.jump(isle.i,isle.j)
    const pair=life(g.zone)
    for(const e of pair){
      assert.ok(knownStack(g.s,e.native.drop))
      g.defeat(e)
      g.defeat(e)
      assert.equal(g.s.changes[e.id].returnAt,g.s.huntTime+huntDelay)
    }
    const next=new Game(JSON.parse(JSON.stringify(g.s)))
    assert.equal(life(next.zone).length,0)
    assert.ok(next.zone.objects.some(o=>o.raider?.leader&&!o.gone))
    for(const e of pair){
      const drop=next.zone.objects.find(o=>o.item===e.native.drop)
      assert.equal(drop.count,1)
      assert.ok(takeLoot(next,drop))
    }
    next.s.x=pair[0].homeX<0?180:-180
    refreshHunt(next,huntDelay)
    const crab=life(next.zone).find(o=>o.id===pair[0].id)
    assert.equal(crab.native,pair[0].native)
    assert.deepEqual([crab.x,crab.y,crab.hp],[pair[0].homeX,pair[0].homeY,pair[0].max])
  }
})

test('all ten shore attack patterns warn before hitting a stationary player',()=>{
  const forms=new Map(shoreSpecies.flat().map(e=>[e.form,e]))
  assert.equal(forms.size,10)
  for(const native of forms.values()){
    const g=visit(0),s=g.s
    const e=shoreEnemy({...g.zone,r:0},s.x+32,s.y)
    Object.assign(e,{native,kind:native.kind,hp:native.hp,max:native.hp,alert:5})
    g.zone.type='coast'
    g.zone.objects=[e]
    g.hurt=0
    const hp=s.hp
    g.tick(.01)
    assert.equal(e.state,'windup',native.name)
    for(let i=0;i<Math.floor(native.delay*60)-1;i++)g.tick(1/60)
    assert.equal(s.hp,hp)
    for(let i=0;i<28;i++)g.tick(1/60)
    assert.equal(s.hp,hp-native.damage,native.name)
  }
})

test('each contributing pilot can pick up their own crab drop',()=>{
  const world=overworld(null,()=>480000)
  function join(id){
    const g=visit(0),isle=encounterSites(g.s).find(p=>p.kind==='island')
    g.jump(isle.i,isle.j)
    const seat=world.seat({id,name:id},()=>true,(g,o)=>g.defeat(o,true))
    seat.before(g)
    const crab=life(g.zone)[0]
    const drops=()=>g.zone.objects.filter(o=>o.item===crab.native.drop)
    return {seat,g,crab,drops}
  }
  const a=join('A'),b=join('B'),watcher=join('C')
  a.g.hit(a.crab,12,'blade')
  a.seat.after(a.g)
  b.seat.before(b.g)
  assert.equal(b.crab.hp,a.crab.hp)
  b.g.hit(b.crab,9999,'blade')
  b.seat.after(b.g)
  for(const {g,drops} of [a,b]){
    assert.equal(drops().length,1)
    assert.ok(takeLoot(g,drops()[0]))
  }
  assert.deepEqual(watcher.drops(),[])
})

test('sandpipers peck on actual beaches, fly up near the player and rest at night',()=>{
  const g=visit(0),{half}=planetBounds(g.s.seed,0)
  const z=beach(g,Math.floor(half*.37/W),0,Math.ceil(half*.72/W))
  const zones=new Map([[z.key,z]])
  function birds(x,y,minutes=720){
    const bodies=[]
    const ctx={save(){},restore(){},fillRect(x,y,w,h){
      if(w===10&&h===5)bodies.push({x:x+5-W/2,y:y+8-H/2})
    }}
    const s={...g.s,i:z.i,j:z.j,x,y,minutes}
    wildlife(ctx,{s,zones,time:0},W,H,W/2,H/2)
    return bodies
  }
  const onFoot=birds(-W,-H)
  assert.ok(onFoot.length)
  const {x,y}=onFoot[0]
  assert.equal(landscape(z,x,y),'sand')
  assert.ok(birds(x,y)[0].y<y-20)
  assert.deepEqual(birds(x,y,0),[])
})

test('shore illustrations use the live sprites and their poses stay inside the pixel outline',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){return {
    getContext(){this.pixels=[];return this},
    drawImage(src){this.source=src},
    fillRect(x,y){
      if(!x||!y||x===this.width-1||y===this.height-1)assert.equal(this.fillStyle,'#251933')
      this.pixels.push([x,y,this.fillStyle])
    }
  }}}
  const sprites=new Set()
  for(const e of shoreSpecies.flat()){
    const base=frontierSprite(e,2)
    const card=byId.get('creature-'+e.id)
    assert.equal(wikiArt(...card.art.slice(1)).source,base)
    sprites.add(JSON.stringify(base.pixels))
    assert.notDeepEqual(frontierSprite(e,10,1,'windup').pixels,base.pixels)
    for(const pose of ['idle','windup','rush','land'])for(let f=0;f<12;f++)
      assert.ok(frontierSprite(e,f,1,pose).pixels.length>150)
  }
  assert.equal(sprites.size,40)
})
