import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { initFishing, fish, cook, fishPanel, fishPrompt, fishingTick, paintFishing, fishValue, ditchRod, craftRod } from '../public/fishing.js'
import { overlayTarget, pointTo, follow } from '../public/path.js'
import { capacity, stacks } from '../public/pack.js'

import { surfaceAt } from '../public/art/terrain.js'

function play(state = newGame(21)) {
  const session = {}
  initFishing(state)
  const g = new Game(state, (type, detail) => {
    if (type === 'save') session.save = JSON.stringify(g.s)
    if (type === 'dialog') session.dialog = detail
  })
  session.game = g
  session.choose = label => {
    const option = session.dialog.buttons.find(([name]) => name.startsWith(label))
    assert.ok(option, `Missing ${label} in ${session.dialog.title}`)
    option[1]()
  }
  session.pool = r => g.jump(0, 0, 63, 58, '', r)
  session.fire = () => g.jump(0, 0, -38, -20)
  return session
}

test('a handline lands catches in all four landing pools with distinct, persistent records and no dialogs',()=>{
  const v=play(),g=v.game
  assert.equal(fish(g),false)
  for(let realm=0;realm<4;realm++){
    v.pool(realm)
    assert.equal(g.ground,'water')
    assert.match(fishPrompt(g),/Cast a line/)
    assert.equal(fish(g),true)
    const f=g.s.fishing
    assert.ok(!f.held.slice(realm*4,realm*4+4).some(Boolean))
    assert.ok(f.lines[0].remaining>=34&&f.lines[0].remaining<=77)
    fishingTick(g,78)
    assert.match(fishPrompt(g),/Collect/)
    assert.equal(fish(g),true)
    const start=realm*4
    assert.equal(f.held.slice(start,start+4).reduce((a,n)=>a+n),1)
    assert.ok(f.best.slice(start,start+4).some(n=>n>0))
    assert.ok(!v.dialog)
  }
  const loaded=play(JSON.parse(v.save)).game
  assert.deepEqual(loaded.s.fishing,g.s.fishing)
  assert.equal(loaded.s.fishing.casts,4)
  assert.ok(loaded.s.fishing.xp>=32)
  assert.deepEqual(fishValue,[1,2,4,9])
})

test('three independent lines wait offscreen, persist through reload and hold exactly one fish each',()=>{
  const v=play(),g=v.game
  v.pool(0)
  const f=g.s.fishing
  for(let i=0;i<3;i++)assert.equal(fish(g),true)
  assert.equal(fish(g),false)
  assert.equal(f.casts,3)
  assert.equal(new Set(f.lines.map(l=>l.tx+','+l.ty)).size,3)
  const z=g.zone
  for(const l of f.lines)assert.equal(surfaceAt(l.tx,l.ty,z.seed,z.r,z.inside,true,z),'water')
  fishingTick(g,10)
  const partial=JSON.parse(JSON.stringify(g.s))
  const v2=play(partial),g2=v2.game
  assert.deepEqual(g2.s.fishing.lines,f.lines)
  v2.pool(1)
  fishingTick(g2,5000)
  assert.ok(g2.s.fishing.lines.every(l=>!l.remaining))
  assert.equal(fish(g2),false)
  assert.equal(g2.s.fishing.xp,0)
  const v3=play(JSON.parse(v2.save)),g3=v3.game
  v3.pool(0)
  for(let i=0;i<3;i++){
    assert.match(fishPrompt(g3),/Collect/)
    assert.ok(fish(g3))
  }
  const q=g3.s.fishing
  assert.equal(q.lines.length,0)
  assert.equal(q.held.reduce((n,a)=>a+n),3)
  fishingTick(g3,100000)
  assert.equal(q.held.reduce((n,a)=>a+n),3)
  assert.match(fishPrompt(g3),/Cast/)
})
test('E chains quick casts, then offers to reel in the rod underfoot instead of casting again',()=>{
  const v=play(),g=v.game,f=g.s.fishing
  v.pool(0)
  g.use();g.use()
  assert.match(g.action,/2\/3 out/)
  const rod=f.lines[1]
  Object.assign(g.s,{x:rod.x,y:rod.y})
  assert.match(g.action,/Reel in · Line 2/)
  g.use()
  v.choose('Cast another')
  assert.equal(f.lines.length,3)
  g.use()
  v.choose('Reel in')
  assert.deepEqual(f.lines.map(l=>l.n),[1,3])
  assert.equal(f.xp,0)
  assert.equal(f.casts,3)
  assert.match(g.action,/Reel in/)
})

test('an old reel button cannot discard a bite, which takes priority over a nearby resource',()=>{
  const v=play(),g=v.game,f=g.s.fishing
  v.pool(0)
  g.use();g.use();g.use()
  fishingTick(g,2)
  const rod=f.lines[0]
  Object.assign(g.s,{x:rod.x,y:rod.y})
  g.zone.objects.push({kind:'tree',x:rod.x+14,y:rod.y,cuts:0,hardness:4})
  g.use()
  rod.remaining=0
  v.choose('Reel in')
  assert.equal(f.lines.length,3)
  assert.match(g.action,/Collect catch · 1/)
  g.use()
  assert.deepEqual(f.lines.map(l=>l.n),[2,3])
  assert.equal(f.held.reduce((a,b)=>a+b),1)
})

test('a float controls its own line even when two rods overlap and another fish is ready',()=>{
  const v=play(),g=v.game,f=g.s.fishing
  v.pool(0)
  g.use();g.use()
  const [first,second]=f.lines
  first.remaining=0
  Object.assign(second,{x:first.x,y:first.y})
  Object.assign(g.s,{x:second.tx,y:second.ty})
  const tap=()=>{
    pointTo(g,...overlayTarget(g,{x:second.tx,y:second.ty}))
    follow(g,1/30)
  }
  tap()
  assert.match(v.dialog.title,/Line 2/)
  v.choose('Keep fishing')
  assert.equal(f.lines.length,2)
  second.remaining=0
  tap()
  assert.deepEqual(f.lines,[first])
  assert.equal(f.casts,2)
})

test('point casts require nearby water, work from shore and snapshot bait, skill and rod upgrades',()=>{
  const v=play(),g=v.game
  v.pool(0)
  while(g.ground==='water')g.s.x++
  assert.notEqual(g.ground,'water')
  assert.match(fishPrompt(g),/Cast/)
  const f=g.s.fishing
  f.bait='shroom';f.rod=true
  const caps=g.s.bag.shroom
  assert.equal(fish(g,{x:g.s.x,y:g.s.y}),false)
  assert.equal(fish(g,{x:180,y:50}),false)
  assert.equal(fish(g,{x:NaN,y:30}),false)
  assert.equal(g.s.bag.shroom,caps)
  assert.ok(fish(g,{x:63,y:58}))
  assert.equal(g.s.bag.shroom,caps-1)
  const l=f.lines[0]
  assert.deepEqual([l.tx,l.ty,l.bait,l.rod,l.rank],[63,58,'shroom',true,1])
  assert.ok(l.remaining<57)
  f.bait='bait';g.s.workshop.bait=1
  assert.ok(fish(g))
  assert.equal(g.s.workshop.bait,0)
  assert.equal(f.bait,'bare')
  fishingTick(g,110)
  assert.ok(fish(g,{x:63,y:58}))
  assert.equal(f.lines[0].n,2)
})
test('malformed saves drop duplicate, invalid and distant line records',()=>{
  const v=play(),g=v.game
  v.pool(0);fish(g)
  const f=g.s.fishing,l=f.lines[0]
  f.casts=3
  f.lines=[l,{...l},{...l,n:3,cast:3,tx:1200}]
  f.track=3;f.bait='constructor'
  initFishing(g.s)
  assert.deepEqual(g.s.fishing.lines,[l])
  assert.equal(g.s.fishing.track,null)
  assert.equal(g.s.fishing.bait,'bare')
})
test('the animation paints the cast, waiting lure, splashes, and catch without generating loot',()=>{
  const v=play(),g=v.game
  let draws=0
  const canvas=new Proxy({canvas:{width:640,height:380}},{get(o,key){return o[key]??(()=>draws++)}})
  v.pool(0);fish(g)
  for(const dt of [.1,.5,10,90]){
    const count=draws
    fishingTick(g,dt);paintFishing(canvas,g,300,155)
    assert.ok(draws>count)
    assert.ok(g.s.fishing.held.every(n=>n===0))
  }
  fish(g)
  assert.ok(g.landed)
  paintFishing(canvas,g,300,155)
  g.time+=1;paintFishing(canvas,g,300,155)
  assert.equal(g.landed,null)
})

test('bait keeps its native species after travel and replacement rods use mixed timber and local ore',()=>{
  const v=play(),g=v.game,{s}=g
  v.pool(1)
  Object.assign(s.bag,{shroom:0,raw1shroom:1,wood:1,raw1tree:1,raw1ore:1})
  s.fishing.bait='shroom'
  assert.ok(fish(g))
  assert.equal(s.bag.raw1shroom,0)
  assert.equal(s.fishing.bait,'bare')
  v.pool(2)
  const next=play(structuredClone(s)),line=next.game.s.fishing.lines[0]
  assert.equal(line.baitId,'raw1shroom')
  assert.ok(ditchRod(next.game,line))
  assert.match(next.dialog.body,/Coalpine/)
  assert.match(next.dialog.body,/Furnace basalt/)
  next.choose('Ditch rod')
  assert.ok(craftRod(next.game))
  const {bag}=next.game.s
  assert.deepEqual([bag.wood,bag.raw1tree,bag.raw1ore,bag.ore],[0,0,0,0])
})

test('a local mushroom frees the slot for stew even when the fish and flowers remain stacked',()=>{
  const v=play(),g=v.game,{s}=g
  v.fire()
  s.fishing.held[0]=s.fishing.caught[0]=2
  s.fishing.cooking=48
  Object.assign(s.bag,{shroom:0,raw1shroom:1,raw2flower:2})
  const free=capacity(s)-stacks(s).length
  for(let id=0;id<free;id++)s.armory.owned.push({id,count:1})
  cook(g)
  v.choose('Pollen minnow')
  assert.match(v.dialog.body,/Cinder morel/)
  assert.match(v.dialog.body,/Halo orchid/)
  v.choose('Glow stew')
  assert.equal(stacks(s).length,capacity(s))
  assert.deepEqual([s.bag.raw1shroom,s.bag.raw2flower,s.fishing.held[0],s.fishing.meals[4]],[0,1,1,1])
})

test('cooking needs a fire, consumes exactly one fish per meal and unlocks herb stew at level two', () => {
  const v = play()
  const g = v.game, f = g.s.fishing
  f.held[0] = f.caught[0] = 5
  g.s.bag.flower = 1
  const before = g.s.bag.shroom
  cook(g)
  assert.ok(!v.dialog)
  v.fire()
  for (let i = 0; i < 4; i++) {
    cook(g)
    v.choose('Pollen minnow')
    assert.ok(!v.dialog.buttons.some(([name]) => name.startsWith('Glow stew')))
    v.choose('Grilled fillet')
  }
  assert.equal(f.cooking, 48)
  cook(g)
  v.choose('Pollen minnow')
  v.choose('Glow stew')
  const loaded = play(JSON.parse(v.save)).game.s
  assert.deepEqual(loaded.fishing.meals, [4, 0, 0, 0, 1])
  assert.equal(loaded.fishing.held[0], 0)
  assert.equal(loaded.fishing.caught[0], 5)
  assert.equal(loaded.bag.flower, 0)
  assert.equal(loaded.bag.shroom, before - 1)
  cook(g)
  assert.equal(v.dialog.title, 'The pan is empty')
})

test('backpack actions spend rod materials, sell without losing records and prevent wasting meals', t => {
  // Capture the same button callbacks used by the browser without a renderer.
  const buttons = []
  function element(tag) {
    const n = { style: {}, append() {}, getContext: () => ({ fillRect() {},createImageData:()=>({data:[]}),putImageData(){} }) }
    if (tag === 'button') buttons.push(n)
    return n
  }
  const original = globalThis.document
  globalThis.document = { createElement: element }
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  const v = play()
  const g = v.game, f = g.s.fishing
  const show = () => {
    buttons.length = 0
    fishPanel(g, element('section'), show)
  }
  const button = name => buttons.find(b => b.textContent.startsWith(name))
  f.held[2] = f.caught[2] = 1
  f.meals[0] = 1
  show()
  assert.ok(button('Craft').disabled)
  g.gain('wood', 3)
  g.gain('ore', 1)
  show()
  button('Craft').onclick()
  assert.ok(f.rod)
  assert.equal(g.s.bag.wood + g.s.bag.ore, 0)
  const before = g.s.bag.coin
  button('Sell').onclick()
  assert.ok(g.s.bag.coin > before)
  assert.equal(f.held[2], 0)
  assert.equal(f.caught[2], 1)
  button('Meals').onclick()
  assert.ok(button('Eat').disabled)
  g.s.hp -= 10
  show()
  button('Eat').onclick()
  assert.equal(g.s.hp, g.max)
  assert.equal(f.meals[0], 0)
  assert.deepEqual(play(JSON.parse(v.save)).game.s.fishing, f)
})

test('remote rod loss needs confirmation, consumes a slot until repaired and awards no XP',()=>{
  const v=play(),g=v.game,{s}=g,f=s.fishing
  v.pool(0)
  for(let i=0;i<3;i++)assert.ok(fish(g))
  const [first,second]=f.lines
  first.remaining=0
  s.pin={r:0,i:first.i,j:first.j,fish:first.cast}
  f.track=first.n
  v.pool(1)
  const before=[s.xp,s.skill.craft,f.xp,s.bag.coin]
  assert.ok(ditchRod(g,first))
  assert.match(v.dialog.body,/Lose this rod.*catch permanently/)
  const stale=v.dialog.buttons[1][1]
  v.choose('Keep rod')
  stale()
  assert.equal(f.lines.length,3)
  assert.equal(f.lost,0)
  assert.ok(ditchRod(g,first))
  v.choose('Ditch rod')
  v.choose('Ditch rod')
  assert.equal(f.lines.length,2)
  assert.equal(f.lost,1)
  assert.equal(f.track,null)
  assert.equal(s.pin,null)
  assert.equal(fish(g),false)
  assert.equal(craftRod(g),false)
  assert.ok(ditchRod(g,second))
  v.choose('Ditch rod')
  assert.equal(f.lost,2)
  assert.ok(ditchRod(g,f.lines[0]))
  v.choose('Ditch rod')
  assert.equal(f.lost,3)
  assert.equal(fish(g),false)
  assert.match(fishPrompt(g),/replacement/)
  const next=play(JSON.parse(v.save)).game
  assert.equal(next.s.fishing.lost,3)
  Object.assign(next.s.bag,{wood:6,ore:3})
  for(let k=0;k<3;k++)assert.ok(craftRod(next))
  assert.equal(craftRod(next),false)
  assert.equal(next.s.bag.wood,0)
  assert.equal(next.s.bag.ore,0)
  assert.equal(next.s.fishing.held.some(Boolean),false)
  assert.deepEqual([next.s.xp,next.s.skill.craft,next.s.fishing.xp,next.s.bag.coin],before)
  for(let i=0;i<3;i++)assert.ok(fish(next))
})

test('legacy deployments from several surfaces migrate once and stay available to recover',()=>{
  const v=play(),g=v.game
  v.pool(0)
  for(let i=0;i<3;i++)assert.ok(fish(g))
  const f=g.s.fishing
  f.casts=5
  delete f.globalRods
  const extra={...f.lines[0],cast:4,remaining:0}
  delete extra.ground
  g.s.surfaces={5:{planetName:'Auri Reach',lines:[extra,{...extra,cast:5,n:2}]}}
  const loaded=play(structuredClone(g.s))
  const next=loaded.game.s.fishing
  assert.equal(next.lines.length,5)
  assert.equal(new Set(next.lines.map(l=>l.n)).size,5)
  assert.equal(next.lines[3].planet,'Auri Reach')
  assert.equal(loaded.game.s.surfaces[5].lines,undefined)
  assert.equal(fish(loaded.game),false)
  assert.ok(ditchRod(loaded.game,next.lines[3]))
  loaded.choose('Ditch rod')
  const reloaded=play(JSON.parse(loaded.save))
  assert.equal(reloaded.game.s.fishing.lines.length,4)
  assert.equal(reloaded.game.s.fishing.lost,1)
})
