import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {region,isThreat} from '../public/world.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {encounterSites} from '../public/encounter-land.js'
import {raiders} from '../public/raider-roster.js'
import {raiderGroup,raiderHP,plunderRaider} from '../public/raiders.js'
import {weaknessOf} from '../public/adventure.js'
import {knownStack} from '../public/pack.js'
import {occupiedBase} from '../public/obstacles.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {refreshHunt,huntDelay} from '../public/respawn.js'
import {steer,advanceBolts} from '../public/enemies.js'
import {overworld} from '../online/overworld.js'

const game=(r=0)=>new Game({...newGame(413),r})
const leader=g=>g.zone.objects.find(o=>o.raider?.leader)
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
function survey(index){
  const g=new Game({...newGame(413),journey:{step:campaign.length}})
  const s=g.s
  s.gear.warp=1
  s.progress[0].boss=true
  s.inOrbit=true
  const run=new Expedition(g)
  s.space.kit.mask=true
  assert.ok(enterPlanet(s,run.bodies.find(o=>o.id==='planet'+index)))
  return new Game(s)
}

test('all twenty planetary crews match the atlas and spawn clear of water, cliffs and obstacles',()=>{
  const found=new Set(),ids=new Set()
  for(let world=0;world<4+surveys.length;world++){
    const g=world<4?game(world):survey(world-4)
    const sites=encounterSites(g.s)
    assert.equal(sites.length,4)
    assert.equal(raiderGroup(g.zone),null)
    for(const site of sites){
      const z=g.at(site.i,site.j),pack=z.objects.filter(o=>o.raider)
      const roster=raiderGroup(z)
      assert.deepEqual(roster,raiderGroup(g.s,site))
      assert.equal(pack.length,site.kind==='graveyard'?5:4,site.name)
      assert.equal(pack.length,roster.length)
      for(const [k,e] of pack.entries()){
        found.add(e.native)
        assert.equal(e.native,roster[k])
        assert.equal(e.raider.family,e.native.family)
        assert.ok(weaknessOf(g,e))
        assert.equal(e.raider.site,site.id)
        assert.equal(e.raider.leader,!k)
        assert.equal(e.hp,raiderHP(z,e.native))
        assert.ok(!ids.has(e.id),e.id)
        ids.add(e.id)
        assert.ok(!terrainBlock(z,e.x,e.y),e.id)
        assert.notEqual(landscape(z,e.x,e.y),'water',e.id)
        assert.ok(!occupiedBase(z,e.x,e.y,4),e.id)
        assert.ok(pack.every(o=>e===o||Math.hypot(e.x-o.x,e.y-o.y)>=34))
      }
    }
  }
  assert.deepEqual(found,new Set(Object.values(raiders)))
})

test('patrols only roam open country away from safe districts and private estates',()=>{
  const seen=new Set(),g=game()
  for(let i=-25;i<=25;i++)for(let j=-25;j<=25;j++){
    const z=region(413,0,i,j)
    const patrol=raiderGroup(z,null)
    if(!patrol)continue
    assert.ok(Math.hypot(i,j)>=10)
    assert.ok(z.type===z.biome||z.type==='graveyard')
    assert.equal(raiderGroup({...z,estateSize:1}),null)
    assert.equal(raiderGroup({...z,inside:'house'}),null)
    assert.equal(raiderGroup({...z,continent:false}),null)
    if(patrol.some(native=>!seen.has(native.family))){
      const objects=g.at(i,j).objects
      const pack=objects.filter(e=>e.raider)
      assert.equal(pack.length,patrol.length)
      for(const e of pack){
        assert.ok(!e.raider.leader&&!e.raider.site)
        assert.ok(objects.every(o=>e===o||!isThreat(o)||Math.hypot(o.x-e.x,o.y-e.y)>=34))
      }
    }
    for(const native of patrol)seen.add(native.family)
  }
  assert.ok(seen.size>=4)
})

test('leader drops use real pack items and deterministic forging rewards',()=>{
  const g=game(),prizes=new Set()
  for(const p of encounterSites(g.s)){
    g.jump(p.i,p.j)
    const e=leader(g)
    const roll=()=>{
      const drops=[]
      plunderRaider(g,e,(item,count)=>drops.push([item,count]))
      return drops
    }
    for(g.s.kills=1;g.s.kills<=40;g.s.kills++){
      const drops=roll()
      assert.deepEqual(roll(),drops)
      assert.equal(drops[0][1],2)
      for(const [item,count] of drops){
        assert.ok(knownStack(g.s,item))
        if(count===1)prizes.add(item)
      }
    }
  }
  assert.deepEqual(prizes,new Set(['resin','starheart','pearl']))
})

test('solo kills preserve site progress and respawn the same leader after a reload',()=>{
  const g=game(),p=encounterSites(g.s)[0]
  g.jump(p.i,p.j)
  const first=leader(g)
  g.hit(first,99999,'blade')
  assert.ok(g.s.changes[p.id]&1)
  assert.equal(g.s.changes[first.id].returnAt,huntDelay)
  const restored=reload(g)
  assert.ok(leader(restored).gone)
  restored.s.x=180
  refreshHunt(restored,huntDelay+1)
  const again=leader(restored)
  assert.equal(again.id,first.id)
  assert.equal(again.hp,first.max)
  assert.ok(!again.gone)
  assert.ok(restored.s.changes[p.id]&1)
})

test('cooperative kills award personal plunder and leader credit to contributors only',()=>{
  let now=1090000
  const world=overworld(null,()=>now)
  const p=encounterSites(game().s)[2]
  function join(id,w=world){
    const g=game()
    g.jump(p.i,p.j)
    const seat=w.seat({id,name:id},()=>true,(g,o)=>g.defeat(o,true))
    seat.before(g)
    return {g,seat,e:leader(g)}
  }
  const a=join('A'),b=join('B'),guest=join('C')
  a.g.hit(a.e,17,'blade')
  a.seat.after(a.g)
  b.seat.before(b.g)
  assert.ok(a.e.hp<a.e.max)
  assert.equal(a.e.hp,b.e.hp)
  b.g.hit(b.e,99999,'blade')
  b.seat.after(b.g)
  for(const {g,e} of [a,b]){
    assert.equal(g.s.kills,1)
    assert.ok(g.s.changes[p.id]&1)
    assert.equal(g.s.changes[e.id],undefined)
    assert.ok(g.s.pack.floor[g.zone.key].some(o=>o.count>=2))
  }
  assert.equal(guest.g.s.kills,0)
  assert.equal(guest.g.s.changes[p.id],undefined)
  const restart=overworld(world.snapshot(),()=>now)
  assert.ok(join('D',restart).e.gone)
  now+=1000*huntDelay+1
  assert.ok(!join('E',restart).e.gone)
})

function arena(native,hp=100){
  const e={x:0,y:0,kind:native.kind,native,raider:{site:'camp',leader:true},
    hp,max:100,phase:0,homeX:0,homeY:0,alert:100,swings:0}
  const g={s:{x:76,y:0,r:0},zone:{type:'forest',objects:[e]},time:10,fx:[],sound(){},pop(){}}
  const tick=()=>{g.time=(e.until||g.time)+.01;steer(g,e,1/30)}
  return {g,e,tick}
}
test('wounded dragons rally their own pack and telegraph a third breath',()=>{
  for(const hp of [100,40]){
    const {g,e,tick}=arena(raiders.drake,hp)
    const helper={kind:'bat',x:125,y:0,raider:{site:'camp'}}
    const stranger={kind:'bat',x:125,y:0}
    g.zone.objects.push(helper,stranger)
    tick()
    assert.equal(!!helper.alert,hp<50)
    assert.equal(stranger.alert,undefined)
    assert.equal(e.state,'windup')
    g.s.y=43
    tick()
    assert.equal(g.fx.length,10)
    assert.equal(g.fx[0].dy,0)
    assert.ok(e.aim.rays[0].y>0)
    tick()
    assert.equal(g.fx.length,20)
    if(hp<50){
      assert.ok(e.aim.third)
      tick()
      assert.equal(g.fx.length,30)
    }
    assert.equal(e.state,'wait')
  }
})
test('the skeleton regent closes diagonal gaps and physical volleys respect cover',()=>{
  const regent=arena(raiders.regent)
  regent.tick()
  assert.equal(regent.e.aim.flanks.length,4)
  assert.equal(regent.e.aim.flanks[0].x,76)
  regent.tick()
  assert.notEqual(regent.e.aim.flanks[0].x,76)
  for(const native of [raiders.gunner,raiders.drake]){
    const {g,tick}=arena(native)
    g.zone.objects.push({kind:'rock',x:22,y:0})
    tick()
    tick()
    advanceBolts(g,.12)
    assert.equal(g.fx[0].life>0,!!native.flies)
  }
})
