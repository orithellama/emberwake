import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { initFishing, fish, cook, fishPanel, fishPrompt, fishingTick, paintFishing, fishValue } from '../public/fishing.js'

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

test('cooking needs a fire, consumes exactly one fish per meal and unlocks herb stew at level two', () => {
  const v = play()
  const g = v.game, f = g.s.fishing
  f.held[0] = f.caught[0] = 3
  g.s.bag.flower = 1
  const before = g.s.bag.shroom
  cook(g)
  assert.ok(!v.dialog)
  v.fire()
  for (let i = 0; i < 2; i++) {
    cook(g)
    v.choose('Pollen minnow')
    assert.ok(!v.dialog.buttons.some(([name]) => name.startsWith('Glow stew')))
    v.choose('Grilled fillet')
  }
  assert.equal(f.cooking, 24)
  cook(g)
  v.choose('Pollen minnow')
  v.choose('Glow stew')
  const loaded = play(JSON.parse(v.save)).game.s
  assert.deepEqual(loaded.fishing.meals, [2, 0, 0, 0, 1])
  assert.equal(loaded.fishing.held[0], 0)
  assert.equal(loaded.fishing.caught[0], 3)
  assert.equal(loaded.bag.flower, 0)
  assert.equal(loaded.bag.shroom, before - 1)
  cook(g)
  assert.equal(v.dialog.title, 'The pan is empty')
})

test('backpack actions spend rod materials, sell without losing records and prevent wasting meals', t => {
  // Capture the same button callbacks used by the browser without a renderer.
  const buttons = []
  function element(tag) {
    const n = { style: {}, append() {}, getContext: () => ({ fillRect() {} }) }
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
