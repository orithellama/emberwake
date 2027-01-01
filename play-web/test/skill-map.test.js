import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,recipes} from '../public/game.js'
import {isThreat,zoneKey} from '../public/world.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {skillDestinations} from '../public/skill-map.js'
import {scoreSkills,skillName} from '../public/score-skills.js'
import {available,harvestStack,rawId} from '../public/harvests.js'
import {woodBlock,woodLevel} from '../public/harvest-levels.js'
import {occupiedBase} from '../public/obstacles.js'
import {refreshHunt} from '../public/respawn.js'
import {refinement} from '../public/refining.js'
import {waterKind} from '../public/art/continents.js'
import {walkable} from '../public/art/terrain.js'
import {skillThreshold} from '../public/progression.js'
import {shoals} from '../public/fish-species.js'

function visit(world,seed=413){
  const frontier=world<4?undefined:world-4
  const s=newGame(world<4?seed:planetSeed(seed,frontier))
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
      prayer:'shrine',thieving:'villager',medicine:'flower',fletching:'log',sailing:'log',woodcutting:'log',mining:'ore',cooking:'fire',engineering:'ship',piloting:'ship'})){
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

function useNode(game,node){
  const {s,zone:z}=game
  for(const [dx,dy] of [[0,18],[0,-20],[-24,0],[24,0],[18,16],[-18,16],[18,-16],[-18,-16]]){
    const x=node.x+dx,y=node.y+dy
    if(Math.abs(x)>=280||Math.abs(y)>=220||!walkable(x,y,z.seed,'',z)||occupiedBase(z,x,y,4))continue
    Object.assign(s,{x,y})
    for(let i=0;i<(node.hardness||1);i++){
      game.cd=0
      game.use(node)
    }
    return
  }
  assert.fail('No space to gather '+node.id)
}

test('the level 1 Woodcutting and Firemaking pins supply two loose logs and a fire on all 20 worlds',()=>{
  const fire=recipes.find(r=>r.id==='fire')
  for(const world of allWorlds){
    const g=visit(world),s=g.s
    const list=skillDestinations(g)
    const lesson=list.find(l=>l.id==='fire'),woodcutting=list.find(l=>l.id==='woodcutting')
    assert.match(woodcutting.hint,/fallen logs .*8 Woodcutting XP/)
    assert.match(lesson.hint,/fallen logs/)
    assert.match(lesson.hint,/15 Firemaking XP/)
    assert.deepEqual(point(lesson.z),point(g.zone))
    assert.deepEqual(point(woodcutting.z),point(g.zone))
    const logs=g.zone.objects.filter(o=>o.kind==='log'&&!o.gone)
    assert.equal(logs.length,2,g.w.name)
    for(const tree of g.zone.objects.filter(o=>o.kind==='tree'&&!o.gone)){
      const id=harvestStack(s,tree)
      if(woodBlock(s,id))assert.ok(!woodcutting.hint.includes(g.itemName(id)),g.w.name)
    }
    for(const log of logs)useNode(g,log)
    assert.deepEqual([available(s,'wood'),s.skill.wood,s.skill.fire,s.professions.construction],[2,16,0,0])
    assert.match(skillDestinations(g).find(l=>l.id==='fire').hint,/have two timber/)
    Object.assign(s,{x:0,y:-42})
    for(const x of [0,32,-32,64,-64,96,-96]){
      if(!g.blocked(fire))break
      if(walkable(x,0,g.zone.seed,'',g.zone))Object.assign(s,{x,y:0})
    }
    assert.equal(g.blocked(fire),'',g.w.name)
    g.craft('fire')
    assert.deepEqual([available(s,'wood'),s.skill.wood,s.skill.fire,s.professions.construction],[0,16,15,0])
  }
})

test('narrow island landings have usable logs and follow their regrowth across saves',()=>{
  const g=visit(4,2)
  const logs=g.zone.objects.filter(o=>o.kind==='log'&&!o.gone)
  assert.equal(logs.length,2)
  useNode(g,logs[0])
  assert.match(skillDestinations(g).find(l=>l.id==='fire').hint,/a fallen log/)
  useNode(g,logs[1])
  Object.assign(g.s,{x:0,y:-42})
  const saved=new Game(structuredClone(g.s))
  const wood=()=>skillDestinations(saved).find(l=>l.id==='woodcutting').hint
  assert.match(wood(),/Wait for fallen logs/)
  const due=Math.max(...logs.map(o=>saved.s.changes[o.id].returnAt))
  refreshHunt(saved,due-saved.s.huntTime)
  assert.match(wood(),/Pick up fallen logs/)
  assert.deepEqual(saved.zone.objects.filter(o=>o.kind==='log'&&!o.gone).map(o=>o.id),logs.map(o=>o.id))
})

test('after logs are gathered, pins recommend standing trees only as their species unlock',()=>{
  const g=visit(0),s=g.s
  for(const log of g.zone.objects.filter(o=>o.kind==='log'&&!o.gone))useNode(g,log)
  Object.assign(s,{x:0,y:-42})
  g.craft('fire')
  const hint=id=>skillDestinations(g).find(l=>l.id===id).hint
  assert.match(hint('woodcutting'),/Chop Heartwood/)
  assert.match(hint('fire'),/Chop Heartwood/)
  const birch=g.zone.objects.find(o=>o.kind==='tree'&&!o.gone&&harvestStack(s,o)==='riverbirch')
  assert.ok(birch)
  useNode(g,birch)
  assert.equal(birch.cuts,0)
  g.train('woodcutting',skillThreshold(woodLevel('riverbirch')))
  assert.match(hint('woodcutting'),/Chop River birch/)
  assert.match(hint('fire'),/Chop River birch/)
  useNode(g,birch)
  assert.equal(s.bag.riverbirch,1)
  assert.equal(birch.kind,'stump')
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
