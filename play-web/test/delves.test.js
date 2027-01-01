import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {monsters} from '../public/world.js'
import {equip,forge,gearInfo} from '../public/gear.js'
import {xpCap} from '../public/progression.js'
import {specialMove} from '../public/disciplines.js'
import {adjustStack,capacity,placeLoot,stacks} from '../public/pack.js'
import {advanceBurns,advanceShots} from '../public/combat.js'
import {thrones,mythicGear} from '../public/mythics.js'
import {runOf,escapeDungeon,advanceTask,task,replay,redeem,wardHint} from '../public/delves.js'

function vault(){
  const g=new Game(newGame(413))
  g.p.dungeon=true
  g.jump(...g.goals.dungeon,0,85,'dungeon')
  return g
}
const reload=g=>new Game(structuredClone(g.s))
const alive=g=>g.zone.objects.filter(o=>monsters.includes(o.kind)&&!o.gone)
const paper=g=>g.zone.objects.find(o=>!o.gone&&o.item==='escapeScroll')
const kill=(g,e)=>{g.defeat(e);g.victory=null}
const clear=g=>alive(g).forEach(e=>kill(g,e))
function fill(s){
  for(let id=0;id<capacity(s)&&stacks(s).length<capacity(s);id++)adjustStack(s,'gear:'+id,1)
  assert.equal(stacks(s).length,capacity(s))
}
function summon(g,id){
  g.s.court.records[id].step=thrones[id].steps.length+1
  assert.ok(replay(g,'throne',id))
  const [boss]=alive(g)
  assert.equal(boss.throne,id)
  return boss
}

test('last kill drops a bound scroll, surviving reload and usable once with a full bag',()=>{
  let g=vault()
  const [i,j]=g.goals.dungeon
  const door=g.at(i,j).objects.find(o=>o.kind==='dungeon')
  const boss=alive(g).find(o=>o.boss)
  kill(g,boss)
  assert.equal(g.p.boss,true)
  assert.equal(paper(g),undefined)
  assert.equal(replay(g),false)
  assert.equal(escapeDungeon(g),false)
  fill(g.s)
  clear(g)
  assert.ok(paper(g))
  g=reload(g)
  assert.equal(escapeDungeon(g),false)
  const scroll=paper(g)
  Object.assign(g.s,{x:scroll.x,y:scroll.y})
  assert.ok(g.use(scroll))
  assert.equal(stacks(g.s).length,capacity(g.s))
  g=reload(g)
  assert.equal(paper(g),undefined)
  assert.ok(escapeDungeon(g))
  assert.deepEqual([g.s.i,g.s.j,g.s.x,g.s.y,g.s.inside],[i,j,door.x,door.y+43,''])
  g.jump(i,j,0,85,'dungeon')
  assert.equal(escapeDungeon(g),false)
  assert.equal(paper(g),undefined)
})

test('boss rematches preserve story, floor loot and chest history, full runs train a quest',()=>{
  const g=vault(),n=alive(g).length
  const record=g.s.court.records[9]
  record.step=3
  const chest=g.zone.objects.find(o=>o.kind==='chest')
  g.mark(chest)
  placeLoot(g,'gear:7209',1)
  runOf(g.s).ms=12500
  clear(g)
  assert.equal(record.progress,1)
  assert.equal(runOf(g.s).best,12500)
  const first=structuredClone(g.s.progress)
  assert.ok(replay(g,'boss'))
  assert.equal(paper(g),undefined)
  assert.equal(alive(g).length,1)
  assert.equal(g.zone.objects.find(o=>o.id===chest.id).v,1)
  runOf(g.s).ms=345
  clear(g)
  assert.equal(record.progress,1)
  assert.deepEqual(g.s.progress,first)
  assert.equal(runOf(g.s).wins,1)
  assert.equal(runOf(g.s).best,12500)
  assert.ok(paper(g))
  assert.ok(replay(g))
  assert.equal(g.zone.objects.find(o=>o.id===chest.id).v,0)
  assert.equal(alive(g).length,n)
  assert.ok(g.zone.objects.find(o=>o.item==='gear:7209'))
  runOf(g.s).ms=9411
  clear(g)
  assert.equal(record.progress,2)
  assert.equal(runOf(g.s).best,9411)
  assert.equal(runOf(g.s).wins,2)
})

test('buried roads require five floors and restore all floors on replay',()=>{
  const g=vault()
  const record=g.s.court.records[6]
  record.step=1
  const descend=i=>g.jump(2,3,0,85,'deep'+i)
  for(let i=1;i<=5;i++){
    descend(i)
    assert.ok(alive(g).length)
    clear(g)
    assert.equal(!!paper(g),i===5)
  }
  assert.ok(replay(g,'boss'))
  assert.equal(alive(g).length,1)
  clear(g)
  assert.equal(record.progress,1)
  assert.ok(replay(g))
  assert.equal(g.s.inside,'deep1')
  descend(5)
  clear(g)
  assert.equal(paper(g),undefined)
  assert.equal(runOf(g.s).done,false)
})

test('quest gates require real levels, actions, locations and costs',()=>{
  const g=vault(),q=thrones[0]
  clear(g)
  assert.equal(replay(g,'throne',0),false)
  assert.equal(advanceTask(g,q),false)
  g.s.level=q.level
  assert.ok(advanceTask(g,q))
  assert.equal(advanceTask(g,q),false)
  g.jump(...g.goals.city)
  assert.ok(advanceTask(g,q))
  Object.assign(g.s.bag,{ore:6,crystal:2})
  assert.equal(advanceTask(g,q),false)
  assert.equal(g.s.bag.ore,6)
  g.s.bag.crystal++
  assert.ok(advanceTask(g,q))
  assert.equal(g.s.bag.ore+g.s.bag.crystal,0)
  assert.equal(task(g,q).unlocked,true)
  g.jump(...g.goals.dungeon,0,85,'dungeon')
  assert.ok(replay(g,'throne',0))
  const copy=reload(g)
  assert.equal(alive(copy)[0].profile.name,q.name)
  assert.equal(alive(copy)[0].max,q.hp)
})

test('all twelve throne fights resist bursts and burns, require three specials, drop gear and unlock one finale',t=>{
  const g=vault()
  clear(g)
  assert.equal(redeem(g,12),false)
  g.s.adventure.kit.lantern=true
  g.s.adventure.light='lantern'
  t.mock.method(Math,'random',()=>0)
  for(const q of thrones){
    const e=summon(g,q.id)
    g.s.x=e.x-12;g.s.y=e.y
    g.hit(e,1e8,'sword',null,true)
    for(let i=3;i>=1;i--){
      assert.equal(e.seals,i)
      assert.ok(e.sealed)
      const hp=e.hp
      advanceBurns(g,1)
      g.hit(e,1e8,'gun')
      assert.equal(e.hp,hp)
      if(q.id===4){
        e.chilledUntil=g.time+2
        g.hit(e,1e8,'gun',null,false,true)
        assert.equal(e.seals,i)
        g.hit(e,10,'staff','ice')
      }
      if(q.id===1||q.id===11){
        const hint='Kill the guards'
        assert.equal(wardHint(g,e),hint)
        g.jump(...g.goals.dungeon)
        g.jump(...g.goals.dungeon,e.x-12,e.y,'dungeon')
        assert.equal(wardHint(g,e),hint)
        alive(g).filter(o=>o.retinue).forEach(o=>kill(g,o))
      }
      if(q.id===2||q.id===10){
        g.s.x+=100
        assert.equal(wardHint(g,e),'Move closer')
        g.s.x-=100
      }
      if(wardHint(g,e).startsWith('Wait')){
        g.hit(e,1e8,'sword',null,false,true)
        assert.equal(e.seals,i)
        e.warning=null
      }
      assert.equal(wardHint(g,e),'F · Break seal')
      g.hit(e,1e8,'sword',null,false,true)
    }
    assert.ok(e.gone,q.name)
    assert.ok(paper(g))
    assert.equal(g.s.court.records[q.id].shards,1)
    assert.ok(g.zone.objects.some(o=>o.item==='gear:'+q.weapon))
    assert.equal(g.s.armory.owned.some(o=>o.id===q.weapon),false)
    g.victory=null
  }
  fill(g.s)
  assert.ok(redeem(g,12))
  assert.equal(redeem(g,12),false)
  assert.equal(g.s.pack.locker['gear:7216'],1)
  g.s.court.records[4].shards=199
  assert.equal(redeem(g,4),false)
  g.s.court.records[4].shards++
  assert.ok(redeem(g,4))
  assert.equal(g.s.court.records[4].shards,0)
  assert.equal(g.s.pack.locker['gear:7208'],1)
})

test('unique gear obeys mastery and cannot be forged, specials and life drain work in combat',()=>{
  const g=vault(),s=g.s
  s.level=60
  s.fighting.special=''
  for(const item of mythicGear){
    assert.equal(gearInfo(item.id).name,item.name)
    assert.equal(forge(g,item.id),false)
    assert.ok(adjustStack(s,'gear:'+item.id,1))
    assert.equal(equip(g,item.id),false)
  }
  s.mastery={sword:xpCap,staff:xpCap,gun:xpCap}
  s.professions.marksmanship=xpCap
  for(const item of mythicGear){
    assert.ok(equip(g,item.id))
    assert.equal(specialMove(s).art.special,item.special)
  }
  assert.ok(equip(g,7213))
  s.hp=12
  const enemy=alive(g)[0]
  s.x=enemy.x-20;s.y=enemy.y
  g.special()
  for(let i=0;i<30;i++)advanceShots(g,.02)
  assert.ok(s.hp>12)
  assert.ok(g.fx.some(f=>f.sigil===9))
})
