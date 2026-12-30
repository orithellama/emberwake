import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {canSail,afloat,Dive,seabed} from '../public/ocean.js'
import {refreshHunt} from '../public/respawn.js'
import {W,generate,region} from '../public/world.js'
import {planetSeed,equipment} from '../public/frontier.js'
import {Expedition} from '../public/space.js'
import {mapMaterial,riverDepth,terrainBlock,landscape} from '../public/art/continents.js'
import {hasPath,pointTo,follow} from '../public/path.js'
import {fish} from '../public/fishing.js'

function sailor(index,kit={skiff:true,dive:true,sub:true},emit){
  const s=newGame(planetSeed(413,index))
  Object.assign(s,{r:index?3:0,frontier:index,planetName:'Reef',fieldRecord:{},x:0,y:196,space:{kit}})
  s.gear.warp=1
  s.progress[0].boss=true
  return new Game(s,emit)
}

test('both ocean maps stream continuous deep water, dry landing sites and navigable straits',()=>{
  for(const index of [0,14]){
    const g=sailor(index),{s}=g
    assert.equal(g.ground,'water')
    assert.equal(mapMaterial(g.zone,0,196,true),'deep-sea')
    assert.ok(afloat(g))
    assert.ok(!canSail(g,'cliff'))
    assert.ok(!canSail({s:{...s,frontier:undefined}},'water'))
    const normal=region(s.seed,s.r,0,0)
    assert.equal(terrainBlock(g.zone,0,196),'water')
    for(let y=-200;y<200;y+=37){
      assert.equal(mapMaterial(g.zone,W/2,y),mapMaterial(g.at(1,0),-W/2,y))
    }
    let ocean=0,ordinary=0
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const zone=generate(s.seed,s.r,i,j,'',true,landscape,{},index)
      const plain=region(s.seed,s.r,i,j)
      for(let x=-240;x<260;x+=60)for(let y=-160;y<200;y+=40){
        if(riverDepth(zone,x,y)===2)ocean++
        if(riverDepth(plain,x,y)===2)ordinary++
      }
    }
    assert.ok(ocean>ordinary*2)
    assert.equal(normal.frontier,undefined)
    assert.ok(g.zone.objects.every(o=>o.gone||riverDepth(g.zone,o.x,o.y)===0))
    assert.ok(pointTo(g,{x:85,y:195},null))
    for(let n=0;n<90&&hasPath(g);n++)g.tick(1/30,...follow(g,1/30))
    assert.ok(s.x>76)
    assert.ok(afloat(g))
    assert.ok(fish(g))
    const reloaded=new Game(structuredClone(g.s))
    assert.ok(afloat(reloaded))
    assert.equal(reloaded.s.x,s.x)
  }
})
test('skiff automatically launches but dive modes require the correct equipment and depth',()=>{
  let menu,mode
  const g=sailor(0,{skiff:true},(type,detail)=>{
    if(type==='dialog')menu=detail
    if(type==='dive')mode=detail
  })
  g.use()
  assert.deepEqual(menu.buttons.map(([label])=>label),['Fishing','Keep sailing'])
  g.s.space.kit.dive=true
  g.use()
  assert.equal(menu.buttons[0][0],'Diving suit')
  menu.buttons[0][1]()
  assert.equal(mode,'dive')
  assert.ok(!menu.buttons.some(([label])=>label==='Submarine'))
  g.s.space.kit.sub=true
  g.use()
  g.move(0,100)
  menu.buttons[1][1]()
  assert.equal(mode,'dive')
})
test('dive suits fit archives, submarines mine seams, and each city rewards restoration once',()=>{
  const g=sailor(0),a=new Dive(g,'dive')
  function visit(d,kind){
    const site=d.city.sites.find(o=>o.kind===kind)
    d.x=site.x;d.y=site.y
    d.use()
  }
  const before=structuredClone(g.s.bag)
  visit(a,'seam')
  assert.equal(a.progress(a.city),0)
  visit(a,'archive')
  visit(a,'city')
  assert.equal(a.progress(a.city),1)
  const reloaded=new Game(structuredClone(g.s))
  const b=new Dive(reloaded,'sub')
  visit(b,'seam')
  visit(b,'seam')
  visit(b,'city')
  visit(b,'city')
  assert.equal(b.progress(b.city),7)
  assert.equal(reloaded.s.bag.coin,before.coin+26)
  assert.equal(reloaded.s.bag.ore,before.ore)
  assert.equal(reloaded.s.bag.raw4ore,before.raw4ore+1)
  assert.equal(reloaded.s.bag.crystal,before.crystal+1)
  b.x+=W
  b.tick(.02,0,0)
  assert.equal(b.progress(b.city),0)
  assert.deepEqual(b.city,seabed(g.s.seed,1,0))
  b.air=17
  visit(b,'air')
  assert.equal(b.air,100)
})
test('sonar stuns eels nearby and obeys a cooldown, oxygen depletion ends exploration',()=>{
  const d=new Dive(sailor(14),'sub')
  const eel=d.eel(d.city)
  d.x=eel.x;d.y=eel.y
  assert.ok(d.sonar())
  assert.ok(!d.sonar())
  d.tick(.1,0,0)
  assert.ok(d.air>99)
  d.tick(6,0,0)
  assert.ok(d.sonar())
  d.tick(200,0,0)
  assert.equal(d.air,0)
})

test('buying a submarine supplies its suit and a legacy sub is never stranded',()=>{
  const run=new Expedition(new Game(newGame(51)))
  Object.assign(run.s.bag,{coin:160,ore:12,crystal:4})
  run.p.glass=1
  assert.ok(run.buy('fit-sub','kit'))
  assert.equal(run.s.bag.coin,0)
  assert.equal(run.p.glass,0)
  assert.deepEqual(run.p.kit,equipment({sub:true,dive:false}))
  assert.ok(run.p.kit.dive&&run.p.kit.sub)
  assert.ok(!run.buy('fit-dive','kit'))
})

function approach(run,kind){
  const site=run.city.sites.find(o=>o.kind===kind)
  run.x=site.x
  run.y=site.y
  return site
}
test('seams refill by ore type across dives and saves without resetting the city',()=>{
  for(const index of [0,14]){
    const g=sailor(index),d=new Dive(g,'sub'),ore=index?'raw18ore':'raw4ore'
    const before=g.s.bag[ore],coins=g.s.bag.coin
    const seam=approach(d,'seam')
    assert.equal(d.action(seam),'Drill '+g.itemName(ore))
    d.use()
    const minutes=index?5:4
    assert.equal(d.action(seam),'Refills in '+minutes+':00')
    d.use()
    assert.equal(g.s.bag[ore],before+1)
    approach(d,'archive');d.hatch();d.use()
    approach(d,'city');d.use()
    assert.equal(d.progress(seam),7)
    d.tick(15,0,0)
    g.s.minutes+=1440 // Sleeping through midnight cannot bypass the cooldown.
    const loaded=new Game(structuredClone(g.s))
    refreshHunt(loaded,minutes*60-16)
    const re=new Dive(loaded,'sub'),mine=approach(re,'seam')
    assert.ok(re.complete(mine))
    assert.equal(re.action(mine),'Refills in 0:01')
    re.use()
    assert.equal(re.s.bag[ore],before+1)
    re.tick(1,0,0)
    assert.ok(!re.complete(mine))
    assert.equal(re.progress(mine),7)
    re.use();re.use()
    assert.equal(re.s.bag[ore],before+2)
    assert.ok(re.complete(mine))
    approach(re,'city');re.use()
    assert.equal(re.s.bag.coin,coins+26)
  }
})

test('legacy restored cities allow drilling again and adjacent sectors cool down separately',()=>{
  const d=new Dive(sailor(0),'sub'),first=approach(d,'seam')
  d.s.ocean[first.key]=63
  assert.ok(!d.complete(first))
  d.use()
  assert.equal(d.progress(first),63)
  d.x+=W
  d.tick(1,0,0)
  const second=approach(d,'seam')
  assert.notEqual(first.key,second.key)
  assert.ok(!d.complete(second))
  d.use()
  assert.equal(d.seamWait(first),239)
  assert.equal(d.seamWait(second),240)
  assert.equal(d.progress(second),2)
})

test('the parked sub must be reached to reboard and air tanks cannot be reset at the hatch',()=>{
  const d=new Dive(sailor(0),'sub')
  d.air=60
  assert.ok(d.hatch())
  assert.equal(d.air,100)
  assert.equal(d.sub,false)
  d.air=25
  d.x+=100
  assert.ok(!d.hatch())
  d.x=d.parked.x
  assert.ok(d.hatch())
  assert.equal(d.air,60)
  assert.ok(d.hatch())
  assert.equal(d.air,25)
  d.hatch()
  approach(d,'air')
  d.use()
  assert.equal(d.air,100)
  d.hatch()
  assert.equal(d.air,100)
})

test('wreck charts only reveal treasure with sonar, vault rewards persist beside old city flags',()=>{
  for(const index of [0,14]){
    const g=sailor(index),d=new Dive(g,'sub'),before=structuredClone(g.s.bag)
    g.s.ocean[d.city.key]=7
    approach(d,'wreck')
    d.use()
    assert.equal(d.progress(d.city),7)
    d.hatch()
    approach(d,'wreck')
    d.use()
    assert.equal(d.progress(d.city),15)
    const vault=approach(d,'vault')
    assert.ok(!d.revealed(vault))
    d.use()
    assert.equal(g.s.bag.coin,before.coin)
    assert.ok(d.sonar())
    assert.ok(d.revealed(vault))
    d.use()
    assert.equal(d.progress(d.city),31)
    const b=new Dive(new Game(structuredClone(g.s)),'dive')
    approach(b,'vault')
    b.sonar()
    b.use()
    assert.equal(b.s.bag.coin,before.coin+14)
    assert.equal(b.s.bag.crystal,before.crystal+1)
    assert.equal(b.s.bag.ore,before.ore)
  }
})
test('Coral Sea hatchlings follow the diver, Night Reef charges expire, both reward native pearls once',()=>{
  for(const index of [0,14]){
    const d=new Dive(sailor(index),'dive')
    const pearl=index?'abysspearl':'reefpearl',before=d.s.bag[pearl]
    approach(d,'rescue')
    d.use()
    assert.ok(d.job)
    if(index){
      d.tick(14.1,0,0)
      assert.equal(d.job,null)
      d.use()
    }
    approach(d,'home')
    if(!index){
      d.use()
      assert.ok(d.job)
      for(let i=0;i<18;i++)d.tick(.05,0,0)
    }
    d.use()
    assert.equal(d.job,null)
    assert.equal(d.progress(d.city),32)
    d.use()
    assert.equal(d.s.bag[pearl],before+1)
  }
})
test('predators telegraph their impact and sonar can interrupt the strike',()=>{
  for(const index of [0,14]){
    const d=new Dive(sailor(index),'dive')
    const c=d.city
    c.stunned=50
    const p=d.predator(c)
    d.x=p.x;d.y=p.y
    d.tick(.01,0,0)
    assert.ok(c.target)
    d.sonar()
    assert.equal(c.target,null)
    d.tick(1.25,0,0)
    assert.ok(d.air>96)
    d.clock=6
    const again=d.predator(c)
    d.x=again.x;d.y=again.y
    d.tick(.01,0,0)
    assert.ok(c.target)
    d.tick(1.2,0,0)
    assert.ok(d.air<82)
  }
})
