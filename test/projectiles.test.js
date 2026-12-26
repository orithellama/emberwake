import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {disciplines,equipArt,selected,tempo} from '../public/disciplines.js'
import {advanceShots} from '../public/combat.js'
import {heroMotion} from '../public/art/motion.js'
import {byId} from '../public/catalogue.js'

function encounter(tool,id,n=1){
  const g=new Game(newGame(10)),s=g.s
  s.mastery={staff:2000,sword:2000,gun:2000}
  s.gear.bow=true
  s.hp=10
  assert.ok(equipArt(s,tool,id))
  const foes=Array.from({length:n},(_,i)=>({kind:'slime',id:String(i),hp:999,max:999,x:s.x+17+i,y:s.y}))
  g.zone.objects=foes
  return {g,s,foes}
}
test('all 20 techniques use their listed normal cost, speed, damage, target count and special',()=>{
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
    if(art.speed)assert.equal(foes[0].hp,999)
    advanceShots(g,.25)
    advanceShots(g,.25)
    assert.equal(foes[0].hp,999-expected,art.id)
    assert.equal(foes.filter(e=>e.hp<999).length,1+(art.chain||0),art.id)
    if(art.heal)assert.equal(s.hp,10+art.heal)
    if(art.chill)assert.equal(foes[0].chilledUntil,art.chill)
    if(art.stun)assert.equal(foes[0].stunned,art.stun)

    const trial=encounter(tool,art.id,14)
    trial.g.special()
    assert.equal(trial.g.specialCD,5)
    assert.equal(trial.s.adventure[meter],tool==='staff'?76:80)
    trial.g.special()
    advanceShots(trial.g,.5)
    assert.equal(trial.foes.filter(e=>e.hp<999).length,art.limit,art.special)
    assert.equal(trial.foes[0].hp,999-Math.round(expected*art.mult),art.special)
    if(art.specialStun)assert.equal(trial.foes[0].stunned,art.specialStun)
    assert.equal(trial.s.hp,10+(art.specialHeal||0))
    assert.equal(trial.s.adventure[meter],tool==='staff'?76:80)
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
      if(e.hp<999){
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
  assert.deepEqual(s.mastery,{staff:2003,gun:2000,sword:2000})
  assert.equal(new Game(structuredClone(s)).s.arts.bow,'longbow')
})
test('a dead or unloaded target cannot award damage, mastery or lifesteal',()=>{
  for(const cancel of [(g,e)=>{e.gone=true},g=>g.jump(0,0,0,0,'cabin')]){
    const {g,s,foes:[e]}=encounter('staff','death')
    g.attack(e)
    cancel(g,e)
    advanceShots(g,.5)
    assert.deepEqual([s.hp,e.hp,s.mastery.staff],[10,999,2000])
  }
})
