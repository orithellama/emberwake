import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,recipes} from '../public/game.js'
import {isThreat,zoneKey} from '../public/world.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {skillDestinations} from '../public/skill-map.js'
import {scoreSkills,skillName} from '../public/score-skills.js'
import {harvestStack,rawId} from '../public/harvests.js'
import {refinement} from '../public/refining.js'
import {waterKind} from '../public/art/continents.js'
import {walkable} from '../public/art/terrain.js'
import {skillThreshold} from '../public/progression.js'
import {shoals} from '../public/fish-species.js'

function visit(world){
  const frontier=world<4?undefined:world-4
  const s=newGame(world<4?413:planetSeed(413,frontier))
  return new Game(Object.assign(s,{frontier,r:world<4?world:surveys[frontier].palette}))
}
const allWorlds=Array.from({length:4+surveys.length},(_,i)=>i)
const point=z=>[z.i,z.j]

test('all 36 skill pins match local resources and facilities on every planet without revealing or loading regions',()=>{
  for(const world of allWorlds){
    const g=visit(world),s=g.s
    g.train('fire',skillThreshold(6))
    const before=structuredClone(s),keys=[...g.zones.keys()]
    const list=skillDestinations(g)
    assert.deepEqual(s,before)
    assert.deepEqual([...g.zones.keys()],keys)
    assert.equal(list.length,scoreSkills.length+6)
    assert.deepEqual(new Set(list.map(row=>row.id)),new Set(scoreSkills))
    for(const [i,l] of list.entries()){
      assert.equal(!!l.work,i<7)
      assert.equal(l.title,skillName(l.id))
      assert.equal(l.level,g.rank(l.id))
      assert.equal(l.z.frontier,s.frontier)
      assert.equal(l.z.r,s.r)
      assert.ok(l.art&&l.name&&l.hint,l.id)
      assert.doesNotMatch(l.hint,/undefined|NaN/)
      if(l.work){
        assert.equal(l.id,'construction')
        assert.deepEqual(point(l.z),point(l.work.site))
        assert.match(l.hint,/Construction XP/)
      }
    }
    const row=id=>list.find(l=>l.id===id)
    const zone=id=>g.at(...point(row(id).z))
    const objects=id=>zone(id).objects.filter(o=>!o.gone)
    for(const [id,kind] of Object.entries({smithing:'forge',craft:'library',diplomacy:'market',
      prayer:'shrine',thieving:'villager',medicine:'flower',fletching:'tree',sailing:'tree',woodcutting:'tree',mining:'ore',cooking:'fire',engineering:'ship',piloting:'ship'})){
      assert.ok(objects(id).some(o=>o.kind===kind),world+' '+id)
    }
    assert.ok(objects('enchanting').some(o=>o.kind==='ore'&&refinement(harvestStack(s,o))?.node==='ore'))
    for(const node of ['flower','shroom']){
      const id=rawId(s,node)
      assert.ok(objects('herbalism').some(o=>o.kind===node&&harvestStack(s,o)===id))
      assert.ok(row('alchemy').hint.includes(g.itemName(id)))
    }
    assert.ok(row('farming').hint.includes(g.itemName(rawId(s,'flower'))))
    assert.ok(row('enchanting').hint.includes(g.itemName(rawId(s,'ore'))))
    for(const id of ['combat','slayer','marksmanship','necromancy'])assert.ok(objects(id).some(isThreat))
    const water=zone('fishing')
    assert.ok([0,100,-100,200,-200].some(x=>[0,-84,84,-168,168].some(y=>waterKind(water,x,y))))
    assert.ok(!s.seen[row('astronomy').z.key])
    assert.deepEqual(point(row('archaeology').z),g.goals.cave)
    for(const [level,kind] of [[3,'market'],[8,'bank']]){
      g.train('thieving',skillThreshold(level))
      const next=skillDestinations(g).find(p=>p.id==='thieving')
      assert.ok(g.at(...point(next.z)).objects.some(o=>o.kind===kind&&!o.gone),world+' '+kind)
      assert.ok(next.hint.includes(kind))
    }
  }
})

test('the Firemaking pin supplies timber and clear ground for a new fire on all 20 worlds',()=>{
  const fire=recipes.find(r=>r.id==='fire')
  for(const world of allWorlds){
    const g=visit(world),s=g.s
    const lesson=skillDestinations(g).find(l=>l.id==='fire')
    assert.match(lesson.hint,/15 Firemaking XP/)
    assert.deepEqual(point(lesson.z),point(g.zone))
    const trees=g.zone.objects.filter(o=>o.kind==='tree'&&!o.gone).slice(0,2)
    assert.equal(trees.length,2)
    for(const tree of trees)for(let chop=0;chop<tree.hardness;chop++){
      g.cd=0
      g.gather(tree)
    }
    assert.equal(s.skill.fire,0)
    const wood=s.skill.wood
    for(const x of [0,32,-32,64,-64,96,-96]){
      if(!g.blocked(fire))break
      if(walkable(x,0,g.zone.seed,'',g.zone))Object.assign(s,{x,y:0})
    }
    assert.equal(g.blocked(fire),'',g.w.name)
    g.craft('fire')
    assert.deepEqual([s.skill.wood,s.skill.fire,s.professions.construction],[wood,15,0])
  }
})

test('training pins follow local beds, rods, parked ships, unexplored sites and open works',()=>{
  const g=visit(5),s=g.s
  const [i,j]=g.goals.cave
  for(const inside of ['','cave'])s.seen[zoneKey(s.r,i,j,inside)]=true
  s.nurseries[5]=[{i:4,j:3,id:rawId(s,'flower'),due:1,x:24,y:24}]
  s.fishing.lines=[0,1].map(n=>({r:s.r,n:n+1,i:8,j:n,ground:shoals.findIndex(o=>o.key==='planet'+n)}))
  s.parking={r:s.r,i:2,j:-5,x:0,y:0}
  s.realms[s.r].sites[2].repairedUntil=s.workMinutes+300
  const list=skillDestinations(g),find=id=>list.find(l=>l.id===id)
  assert.deepEqual(point(find('farming').z),[4,3])
  assert.match(find('farming').hint,/Ready to harvest/)
  assert.deepEqual(point(find('fishing').z),[8,1])
  assert.match(find('fishing').hint,/rod 2/)
  assert.deepEqual(point(find('piloting').z),[2,-5])
  assert.equal(list[6].work.index,2)
  assert.equal(list[6].work.open,false)
  for(const skill of ['astronomy','archaeology']){
    const z=find(skill).z
    assert.ok(!s.seen[z.key])
    const before=s.professions[skill]
    g.jump(z.i,z.j)
    assert.ok(s.professions[skill]>before)
  }
})
