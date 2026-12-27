import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {canSail,afloat,Dive,seabed} from '../public/ocean.js'
import {W,generate,region} from '../public/world.js'
import {planetSeed} from '../public/frontier.js'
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
  assert.equal(reloaded.s.bag.ore,before.ore+2)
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
