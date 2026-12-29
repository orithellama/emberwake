import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, newGame, expandWorld} from '../public/game.js'
import {layout,region,zoneKey,generate,monsters} from '../public/world.js'
import {landscape} from '../public/art/continents.js'
import {windUp,impact} from '../public/bosses.js'

test('continental landmarks are spread out, all twelve biomes and eight discoveries are present',()=>{
  const biomes=new Set(),places=new Set()
  for(let r=0;r<4;r++){
    const goals=layout(381,r,true)
    for(const [kind,[i,j]] of Object.entries(goals)){
      assert.ok(Math.hypot(i,j)>=2.5)
      assert.equal(region(381,r,i,j).type,kind)
      assert.equal(generate(381,r,i,j,'',true,landscape).type,kind)
    }
    for(let i=-16;i<17;i++)for(let j=-16;j<17;j++){
      const z=region(381,r,i,j)
      biomes.add(z.biome);places.add(z.type)
    }
  }
  assert.equal(biomes.size,12)
  for(const id of ['rainforest','tundra','elfwood','desert','obsidian','sulfur'])assert.ok(biomes.has(id))
  for(const name of ['caravan','observatory','shipwreck','sanctuary','graveyard','oasis','watchpost','fair'])assert.ok(places.has(name))
})
test('continuous surfaces and movement agree off the old bridge axes in both directions',()=>{
  const g=new Game(newGame(11))
  for(let i=-5;i<5;i++){
    const a=region(11,0,i,2),b=region(11,0,i+1,2),c=region(11,0,i,3)
    for(let k=-200;k<200;k+=6){
      assert.equal(landscape(a,280,k),landscape(b,-280,k))
      assert.equal(landscape(a,k,220),landscape(c,k,-220))
    }
  }
  g.s.pin={i:1,j:0,r:0}
  assert.equal(g.target().pin,true)
  g.move(280.5,179)
  assert.equal(g.s.i,1)
  assert.equal(g.s.y,179)
  assert.ok(!g.s.pin)
  g.move(-281,179)
  assert.equal(g.s.i,0)
})
test('waystones require discovery and remain usable after a reload',()=>{
  const g=new Game(newGame(424))
  const [i,j]=g.goals.village
  g.travel({r:0,i,j,x:0,y:0})
  assert.equal(g.s.i,0)
  g.jump(i,j)
  const stone=g.zone.objects.find(o=>o.waystone)
  g.move(stone.x,stone.y+9)
  g.use()
  g.jump(0,0)
  const h=new Game(JSON.parse(JSON.stringify(g.s)))
  h.travel(h.s.waystones[zoneKey(0,i,j)])
  assert.equal(h.zone.type,'village')
  assert.equal(h.s.x,stone.x)
})
test('island expansion preserves the pilot, opened chests, letters and guardian defeats',()=>{
  const g=new Game(newGame(3,false))
  g.s.level=12;g.s.hp=g.max;g.p.letter=true;g.p.dungeon=true
  g.s.gear.warp=1;g.s.bag.wood=47
  g.mark(g.zone.objects.find(o=>o.kind==='chest'))
  g.jump(...g.goals.dungeon,0,0,'dungeon')
  const guardian=g.zone.objects.find(o=>o.boss)
  g.hit(guardian,guardian.max*2,'sword')
  const h=new Game(expandWorld(g.s))
  assert.equal(g.s.inside,'dungeon')
  assert.equal(h.s.bag.wood,47)
  assert.equal(h.zone.type,'harbor')
  assert.equal(h.zone.objects.find(o=>o.kind==='chest').v,1)
  h.jump(...h.goals.village)
  assert.ok(h.zone.objects.find(o=>o.kind==='letter').gone)
  h.jump(...h.goals.dungeon,0,0,'dungeon')
  assert.ok(h.zone.objects.find(o=>o.boss).gone)
  assert.ok(h.p.boss&&h.s.gear.warp)
})
test('warning shapes deal damage only in the marked area and only when they expire',()=>{
  for(const [r,hit,safe] of [[0,[12,21],[59,0]],[1,[0,88],[24,24]],[2,[50,34],[100,0]],[3,[48,31],[0,0]]]){
    for(const [pos,expected] of [[hit,true],[safe,false]]){
      const game={s:{r,x:0,y:0},time:0,fx:[],sound(){}}
      const boss={x:0,y:0,hp:40,max:100}
      windUp(game,boss)
      assert.equal(impact(game,boss),false)
      ;[game.s.x,game.s.y]=pos
      boss.x=200;boss.y=-60
      boss.warning.life=0
      assert.equal(impact(game,boss),expected)
      assert.equal(impact(game,boss),false)
    }
  }
})
test('four enemy types telegraph attacks and commit to the original target',()=>{
  for(const kind of ['slime','demon','bat','wraith']){
    const g=new Game(newGame(28))
    const [e]=g.zone.objects.filter(o=>monsters.includes(o.kind))
    g.zone.objects=[e]
    Object.assign(e,{kind,x:30,y:-42})
    for(let i=0;i<30&&e.state!=='windup';i++)g.tick(.02)
    assert.equal(e.state,'windup')
    const aim={...e.aim}
    g.s.y=66
    for(let i=0;i<41;i++)g.tick(.02)
    assert.deepEqual(e.aim,aim)
    if(kind==='wraith')assert.ok(g.fx.some(o=>o.bolt))
    else assert.ok(['rush','wait'].includes(e.state))
  }
})
