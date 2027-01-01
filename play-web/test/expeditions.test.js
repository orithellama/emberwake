import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {biomeAt,region,W,H} from '../public/world.js'
import {landscape,mapMaterial,terrainBlock} from '../public/art/continents.js'
import {fieldYield,fieldRecipes,planetRecipes,localMint,attuned} from '../public/regions.js'
import {earnMoney,funds} from '../public/currency.js'
import {lairs} from '../public/lairs.js'
import {trail} from '../public/trail.js'
import {refreshHunt,huntDelay} from '../public/respawn.js'
import {stacks} from '../public/pack.js'
import {tickVents} from '../public/high-country.js'

test('Bloomreach climbs to snow through woodland and alpine slopes over continuous terrain',()=>{
  for(const seed of [413,1214,23,764]){
    const line=[]
    for(let j=0;j>=-10;j-=.05){
      const id=biomeAt(seed,0,0,j)
      if(line.at(-1)!==id)line.push(id)
    }
    assert.ok(line.indexOf('forest')>0)
    assert.ok(line.indexOf('highlands')>line.indexOf('forest'))
    assert.ok(line.indexOf('tundra')>line.indexOf('highlands'))
    for(const b of ['forest','rainforest','elfwood','desert','highlands','tundra']){
      const s=newGame(seed),[i,j]=trail(s,b,25)
      const a=region(seed,0,i,j),c=region(seed,0,i+1,j)
      for(let y=-H/2;y<H/2;y+=11){
        assert.equal(landscape(a,W/2,y),landscape(c,-W/2,y))
        assert.equal(terrainBlock(a,W/2,y),terrainBlock(c,-W/2,y))
        assert.equal(mapMaterial(a,W/2,y,true,true),mapMaterial(c,-W/2,y,true,true))
      }
    }
  }
})

test('a regional harvest grants a stack and crafting spends it once',()=>{
  const game=new Game(newGame(413)),s=game.s
  s.skill.wood=skillThreshold(woodLevel('ironbark'))
  let n=0
  for(let j=-4;j<=4&&n<2;j++)for(let i=-5;i<=5&&n<2;i++){
    if(biomeAt(s.seed,0,i,j)!=='forest')continue
    game.jump(i,j)
    for(const o of game.zone.objects){
      if(o.gone||fieldYield(game.zone,o)?.id!=='ironbark')continue
      const kind=o.kind
      for(let i=0;i<6&&kind===o.kind;i++){game.cd=0;game.gather(o)}
      if(++n===2)break
    }
  }
  assert.equal(stacks(s).find(e=>e.id==='ironbark').count,2)
  assert.equal(s.bag.wood,0)
  const recipe=fieldRecipes.find(r=>r.biome==='forest')
  s.bag.ore=recipe.cost.ore
  game.craft(recipe.id)
  assert.equal(s.bag.ironbark,2,'reserve the two named pieces for the kit')
  s.bag.wood=recipe.cost.wood
  game.craft(recipe.id)
  assert.equal(s.gear[recipe.id],1)
  assert.equal(s.bag.ironbark,0)
  assert.equal(s.bag.wood,0)
  assert.equal(s.bag.ore,0)
  const after={...s.bag}
  game.craft(recipe.id)
  assert.deepEqual(s.bag,after)
})

test('each world mints its own currency and only its local relic can be made there',()=>{
  const names=new Set()
  for(const [index,r] of planetRecipes.entries()){
    const s=newGame(243)
    if(index<4)s.r=index
    else s.frontier=index-4
    const game=new Game(s)
    names.add(localMint(s))
    Object.assign(s.bag,r.cost)
    s.skill.craft=432
    const before={...s.bag}
    game.craft(r.id)
    assert.deepEqual(s.bag,before)
    assert.equal(attuned(s),false)
    for(let i=0;i<r.fee;i++)earnMoney(game,'monster')
    assert.equal(funds(s,r.mint),r.fee)
    const loaded=new Game(structuredClone(s))
    assert.equal(funds(loaded.s,r.mint),r.fee)
    loaded.craft(r.id)
    assert.equal(funds(loaded.s,r.mint),0)
    assert.ok(attuned(loaded.s))
    delete loaded.s.frontier
    loaded.s.r=(index+1)%4
    if(index%4===3&&index>=4)loaded.s.r=1
    assert.equal(attuned(loaded.s),false)
    assert.match(game.blocked(planetRecipes[(index+1)%planetRecipes.length]),/Visit/)
  }
  assert.equal(names.size,20)
})

test('five active minutes restore a veteran after a reload, but never a lair boss',()=>{
  const g=new Game(newGame(413))
  const lair=lairs(413,0)[1]
  g.jump(lair.i,lair.j)
  const foe=g.zone.objects.find(o=>o.native?.veteran&&!o.gone)
  const boss=g.zone.objects.find(o=>o.native?.lair)
  assert.ok(foe.max>400)
  g.defeat(foe)
  assert.ok(g.s.skill.combat>18)
  g.defeat(boss)
  assert.ok(!g.p.boss)
  assert.ok(g.victory.body.includes('crowns'))
  g.s.minutes+=86400
  g.jump(0,0)
  refreshHunt(g,299)
  const re=new Game(structuredClone(g.s))
  re.jump(lair.i,lair.j,foe.x>0?-107:107,0)
  const lookup=e=>re.zone.objects.find(o=>o.id===e.id)
  assert.ok(lookup(foe).gone)
  assert.equal(huntDelay,300)
  refreshHunt(re,1)
  assert.equal(lookup(foe).gone,false)
  assert.equal(lookup(foe).hp,foe.max)
  assert.equal(re.s.changes[foe.id],undefined)
  assert.equal(lookup(boss).gone,true)
})

test('steam vents show a safe interval before erupting and respect baffles',()=>{
  const g=new Game({...newGame(333),r:1})
  const s=g.s
  g.jump(...trail(s,'sulfur'))
  const v=g.zone.objects.find(o=>o.vent)
  assert.ok(v)
  Object.assign(s,{x:v.x,y:v.y})
  g.time=200-Math.abs(v.x*7+v.y*13)*.017
  g.hurt=0
  const hp=s.hp
  tickVents(g)
  assert.equal(s.hp,hp)
  g.time+=2.6
  tickVents(g)
  const loss=hp-s.hp
  assert.ok(loss>0)
  s.gear.kit_sulfur=1
  g.hurt=0
  tickVents(g)
  assert.ok(hp-s.hp>loss&&hp-s.hp<loss*2)
})
