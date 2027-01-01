import {harvestStack} from '../public/harvests.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {advanceShots} from '../public/combat.js'
import {areaAt,monsters} from '../public/world.js'

test('weapon reach, chains, special cooldowns and short teleport work in combat',()=>{
  const game=new Game(newGame(10))
  const foes=game.zone.objects.filter(o=>o.kind==='slime')
  for(const [i,o] of foes.entries())Object.assign(o,{x:85+i*16,y:-42,max:200,hp:200})
  game.attack()
  assert.equal(foes[0].hp,200)
  game.changeStyle()
  game.cd=0;game.attack()
  assert.equal(foes[0].hp,200)
  advanceShots(game,.15)
  assert.ok(foes[0].hp<200)
  assert.equal(foes[1].hp,200)
  game.changeStyle()
  game.cd=0;game.attack()
  advanceShots(game,.16)
  assert.equal(foes[1].hp,200)
  advanceShots(game,.04)
  assert.ok(foes[1].hp<200)
  game.special()
  advanceShots(game,.25)
  assert.ok(foes.every(e=>e.stunned>0))
  const hp=foes.map(e=>e.hp)
  game.special()
  assert.deepEqual(foes.map(e=>e.hp),hp)
  game.blink()
  const end=game.s.y
  assert.ok(end>0)
  game.blink()
  assert.equal(game.s.y,end)
})

test('expedition locks, safe return and the fifth-floor cache persist separately from story bosses',()=>{
  let session
  const g=new Game(newGame(902),(type,data)=>{if(type==='dialog')session=data})
  let i=2
  while(!['quarry','ruins'].includes(areaAt(902,0,i,0,true)))i++
  g.jump(i,0,0,-43)
  g.use();session.buttons[0][1]()
  for(let n=1;n<=5;n++){
    assert.equal(g.zone.depth,n)
    const door=g.zone.objects.find(o=>o.vault||o.deeper)
    g.move(door.x,door.y+15)
    assert.equal(g.nearby.id,door.id)
    g.use()
    assert.equal(g.zone.depth,n)
    assert.equal(door.v,n===5?0:g.s.r)
    for(const enemy of g.zone.objects.filter(o=>monsters.includes(o.kind)))g.hit(enemy,9999,'sword')
    g.use()
  }
  assert.equal(g.p.vaults,1)
  assert.ok(!g.p.boss)
  const restored=new Game(JSON.parse(JSON.stringify(g.s)))
  assert.equal(restored.nearby.v,1)
  restored.use()
  assert.equal(restored.p.vaults,1)
  restored.move(0,104)
  restored.use()
  assert.equal(restored.zone.depth,4)
})

test('woodcutting takes four or five timed chops, preserves progress and pays once',()=>{
  const sizes=new Set()
  for(let seed=1;seed<12;seed++){
    let g=new Game(newGame(seed))
    const tree=g.zone.objects.find(o=>o.kind==='tree')
    const id=harvestStack(g.s,tree)
    const required=skillThreshold(woodLevel(id))
    if(required){
      g.s.skill.wood=required-1
      g.gather(tree)
      assert.equal(tree.cuts,0,id+' below its Woodcutting threshold')
      assert.equal(g.s.chops[tree.id],undefined)
      assert.equal(g.s.bag[id],0)
      assert.equal(g.cd,0)
    }
    g.s.skill.wood=required
    sizes.add(tree.hardness)
    g.gather(tree);g.gather(tree)
    assert.equal(tree.cuts,1)
    assert.equal(g.s.bag.wood,0)
    g=new Game(JSON.parse(JSON.stringify(g.s)))
    const oak=g.zone.objects.find(o=>o.id===tree.id)
    assert.equal(oak.cuts,1)
    for(let i=1;i<tree.hardness;i++){
      assert.equal(oak.kind,'tree')
      g.gather(oak)
      for(let f=0;f<25;f++)g.tick(1/60)
    }
    assert.equal(oak.kind,'stump')
    assert.ok(g.fx.some(e=>e.fall))
    assert.ok(!g.s.chops[oak.id])
    assert.equal(g.s.bag[id],1)
    g.gather(oak)
    assert.equal(g.s.bag[id],1)
  }
  assert.deepEqual(sizes,new Set([4,5]))
})

test('all four trophy abilities work after reload and the Lowbell Chime works once per day',()=>{
  const save=newGame(324)
  for(const p of save.progress)p.boss=true
  let g=new Game(JSON.parse(JSON.stringify(save)))
  g.s.hp=22
  const slime=g.zone.objects.find(o=>o.kind==='slime')
  g.hit(slime,slime.hp-3,'gun')
  assert.ok(slime.gone)
  assert.equal(g.s.hp,26)
  assert.ok(g.fx.some(e=>e.defeat==='slime'))
  g.blink()
  assert.equal(g.blinkCD,2)
  g.hurt=0;g.takeHit(900)
  assert.equal(g.s.hp,Math.ceil(g.max/2))
  g=new Game(JSON.parse(JSON.stringify(g.s)))
  g.hurt=0;g.takeHit(900)
  assert.ok(g.fallen>0)
  assert.ok(g.fx.some(e=>e.defeat==='hero'))
  for(let i=0;i<60;i++)g.tick(1/60)
  assert.equal(g.s.hp,g.max)
  g.s.minutes+=1440;g.hurt=0;g.takeHit(900)
  assert.equal(g.s.hp,Math.ceil(g.max/2))
})
