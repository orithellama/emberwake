import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {bindMove,disciplines,equipArt,preparedSpell,selected,tempo} from '../public/disciplines.js'
import {advanceBurns,advanceShots} from '../public/combat.js'
import {skillThreshold} from '../public/progression.js'
import {heroMotion} from '../public/art/motion.js'
import {byId} from '../public/catalogue.js'

function encounter(tool,id,n=1){
  const g=new Game(newGame(10)),s=g.s
  const level=disciplines[tool].find(a=>a.id===id).level
  s.mastery={staff:Math.max(4000,skillThreshold(level)),sword:Math.max(4000,skillThreshold(level)),gun:Math.max(4000,skillThreshold(level))}
  s.professions.marksmanship=Math.max(4000,skillThreshold(level))
  s.gear.bow=true
  s.hp=10
  assert.ok(equipArt(s,tool,id))
  // A rank VI special can kill a 999 HP target and trigger a level-up heal.
  const foes=Array.from({length:n},(_,i)=>({kind:'slime',id:String(i),hp:9999,max:9999,x:s.x+17+i,y:s.y}))
  g.zone.objects=foes
  return {g,s,foes}
}
test('all 69 techniques use their listed normal cost, speed, damage, target count and special',()=>{
  for(const [tool,arts] of Object.entries(disciplines))for(const art of arts){
    const meter=tool==='staff'?'mana':'stamina'
    const {g,s,foes}=encounter(tool,art.id,14)
    const page=byId.get('art-'+art.id)
    assert.equal(page.name,art.name)
    assert.equal(page.stats.Cost,art.cost+' '+meter)
    const expected=g.damageFor(tool,art)
    g.attack(foes[0])
    assert.equal(g.cd,art.delay)
    assert.equal(s.adventure[meter],100-art.cost)
    if(art.speed)assert.equal(foes[0].hp,9999)
    advanceShots(g,.25)
    advanceShots(g,.25)
    assert.equal(foes[0].hp,9999-expected,art.id)
    assert.equal(foes.filter(e=>e.hp<9999).length,1+(art.chain||0),art.id)
    if(art.heal)assert.equal(s.hp,10+art.heal)
    if(art.chill)assert.equal(foes[0].chilledUntil,art.chill)
    if(art.stun)assert.equal(foes[0].stunned,art.stun)

    const trial=encounter(tool,art.id,14)
    trial.g.special()
    assert.equal(trial.g.specialCD,5)
    assert.equal(trial.s.adventure[meter],tool==='staff'?76:80)
    trial.g.special()
    advanceShots(trial.g,.5)
    assert.equal(trial.foes.filter(e=>e.hp<9999).length,art.limit,art.special)
    assert.equal(trial.foes[0].hp,9999-Math.round(expected*art.mult),art.special)
    if(art.specialStun)assert.equal(trial.foes[0].stunned,art.specialStun)
    assert.equal(trial.s.hp,Math.min(trial.g.max,10+(art.specialHeal||0)))
    assert.equal(trial.s.adventure[meter],tool==='staff'?76:80)
  }
})
test('a quick spell is independent of the staff attack, hand, tool, bow and reload',()=>{
  const {g,s,foes:[foe]}=encounter('staff','ice')
  assert.equal(preparedSpell(s),undefined)
  s.mastery.staff=skillThreshold(disciplines.staff.find(a=>a.id==='thunder').level)
  assert.ok(bindMove(s,'spell','thunder'))
  assert.equal(selected(s).id,'ice')
  assert.ok(equipArt(s,'staff','firewave'))
  g.changeStyle()
  assert.equal(selected(s).id,'bow')
  assert.equal(preparedSpell(s).id,'thunder')
  g.changeStyle()
  assert.equal(selected(s).id,'sword')
  assert.ok(equipArt(s,'gun','gun'))
  assert.ok(equipArt(s,'bow','longbow'))
  assert.equal(s.slot,6)
  assert.equal(preparedSpell(s).id,'thunder')
  const reload=new Game(structuredClone(s))
  assert.equal(preparedSpell(reload.s).id,'thunder')
  assert.equal(selected(reload.s,'staff').id,'firewave')
  s.slot=2
  g.cast()
  assert.equal(g.swing.weapon,'thunder')
  assert.equal(s.slot,2)
  assert.equal(selected(s,'staff').id,'firewave')
  assert.ok(bindMove(s,'spell',''))
  assert.ok(equipArt(s,'staff','ice'))
  assert.equal(preparedSpell(s),undefined)
  advanceShots(g,.2)
  assert.equal(foe.infusion.type,'spark')
})

test('auto aim and specials use the extended reach without shortening flight time',()=>{
  for(const [tool,id,reach] of [['gun','rifle',207],['bow','bow',146],['bow','crossbow',163],['staff','staff',133],['staff','earth',114]]){
    const {g,s,foes:[e]}=encounter(tool,id)
    const art=selected(s)
    assert.equal(art.range,reach)
    e.x=s.x+reach-1
    g.face=[1,0]
    g.attack()
    assert.equal(g.fx.find(f=>f.shot).to,e)
    advanceShots(g,(reach-2)/tempo(s,art).speed)
    assert.equal(e.hp,9999)
    advanceShots(g,.01)
    assert.ok(e.hp<9999)
    e.x=s.x+art.radius+1
    g.special()
    assert.equal(g.specialCD,0)
    e.x-=2
    g.special()
    assert.ok(g.specialCD>0)
    assert.ok(g.fx.some(f=>f.shot?.special&&f.to===e))
  }
})

test('quick spells preserve their school and rank on a chain even after changing spells',()=>{
  const {g,s,foes:[a,b]}=encounter('staff','thunder',2)
  a.x=s.x+132;b.x=a.x+5
  g.face=[1,0]
  assert.ok(bindMove(s,'spell','thunder'))
  assert.ok(equipArt(s,'gun','gun'))
  g.cast()
  assert.equal(g.swing.art.school,'lightning')
  assert.equal(g.swing.art.rank,3)
  assert.ok(bindMove(s,'spell','water'))
  advanceShots(g,.2)
  const bounce=g.fx.find(f=>f.bounce)
  assert.equal(bounce.ox,a.x)
  assert.equal(bounce.to,b)
  advanceShots(g,.1)
  const impacts=g.fx.filter(f=>f.weapon==='thunder')
  assert.equal(impacts.length,2)
  assert.ok(impacts.every(f=>f.art===g.swing.art))
})

test('a healing volley shows a return trail only for health actually restored',()=>{
  const {g,s}=encounter('staff','heaven',5)
  s.hp=g.max-4
  g.special()
  advanceShots(g,.1)
  assert.deepEqual(g.fx.filter(f=>f.restored).map(f=>f.restored),[4])
  assert.equal(s.hp,g.max)
})

test('Thunder stuns and branches at half damage beyond the reach of Spark',()=>{
  for(const id of ['spark','thunder']){
    const {g,s,foes:[a,b,c]}=encounter('staff',id,3)
    b.x=a.x+68
    c.x=a.x+81
    const art=selected(s),damage=g.damageFor('staff',art)
    g.attack(a)
    advanceShots(g,.1)
    assert.equal(a.hp,9999-damage)
    assert.equal(b.hp,9999)
    advanceShots(g,.1)
    assert.equal(b.hp,id==='thunder'?9999-Math.ceil(damage/2):9999)
    assert.equal(c.hp,9999)
    if(id==='thunder'){
      assert.ok(a.stunned>0)
      assert.equal(b.stunned,a.stunned)
      assert.equal(b.infusion.type,'spark')
    }
  }
})

test('infernal spells only ignite from rank three and burn once per second',()=>{
  for(const id of ['brimstone','hellgate']){
    const {g,foes:[e]}=encounter('staff',id)
    g.attack(e)
    advanceShots(g,.1)
    const hp=e.hp
    for(let i=1;i<=5;i++){
      advanceBurns(g,1)
      assert.equal(e.hp,id==='hellgate'?hp-5*Math.min(i,4):hp)
    }
    assert.equal(e.burn,undefined)
  }
})
test('pistol hits a stationary foe later under low gravity, at both 30 and 120 fps',()=>{
  function time(r,inside,fps){
    const {g,s,foes:[e]}=encounter('gun','gun')
    s.r=r;s.inside=inside
    e.x=s.x+127
    e.stunned=5
    g.attack(e)
    const duration=127/tempo(s,selected(s)).speed
    for(let i=1;i<=fps;i++){
      g.tick(1/fps)
      if(e.hp<9999){
        assert.ok(i/fps>=duration-1e-8&&i/fps<duration+1/fps)
        return i/fps
      }
    }
    assert.fail('projectile never arrived')
  }
  for(const fps of [30,120]){
    const moon=time(0,'moon',fps),heavy=time(1,'',fps),normal=time(0,'',fps)
    assert.ok(heavy<normal&&normal<moon)
  }
})
test('a spell in flight retains its element and skill through equipment changes',()=>{
  const {g,s,foes:[e]}=encounter('staff','ice')
  g.attack(e)
  assert.ok(equipArt(s,'bow','longbow'))
  assert.match(heroMotion(g,{x:0,y:0}).pose,/:staff$/)
  advanceShots(g,.1)
  assert.equal(e.infusion.type,'frost')
  assert.equal(e.chilledUntil,3)
  assert.deepEqual(s.mastery,{staff:4003,gun:4000,sword:4000})
  assert.equal(new Game(structuredClone(s)).s.arts.bow,'longbow')
})
test('a dead or unloaded target cannot award damage, mastery or lifesteal',()=>{
  for(const cancel of [(g,e)=>{e.gone=true},g=>g.jump(0,0,0,0,'cabin')]){
    const {g,s,foes:[e]}=encounter('staff','death')
    g.attack(e)
    cancel(g,e)
    advanceShots(g,.5)
    assert.deepEqual([s.hp,e.hp,s.mastery.staff],[10,9999,4000])
  }
})
