import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { initFishing, fish, cook, fishPanel } from '../public/fishing.js'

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

test('a handline can land catches in all four landing pools with distinct, persistent records', () => {
  const v = play()
  const g = v.game
  fish(g)
  assert.equal(g.s.fishing.casts, 0)
  // Follow the four consecutive wakes and bites for this seeded voyage.
  const route = [
    ['The rocks', 'Reel in'], ['The reeds', 'Reel in'],
    ['The reeds', 'Give slack'], ['The reeds', 'Wait'],
  ]
  route.forEach(([place, bite], realm) => {
    v.pool(realm)
    assert.equal(g.ground, 'water')
    fish(g)
    v.choose(place)
    const hook = v.dialog.buttons.find(([label]) => label === bite)[1]
    hook()
    hook()
    const start = realm * 4
    const f = g.s.fishing
    assert.equal(f.held.slice(start, start + 4).reduce((a, n) => a + n), 1)
    assert.ok(f.best.slice(start, start + 4).some(n => n > 0))
  })
  const loaded = play(JSON.parse(v.save)).game
  assert.deepEqual(loaded.s.fishing, g.s.fishing)
  assert.equal(loaded.s.fishing.casts, 4)
  assert.ok(loaded.s.fishing.xp >= 32)
})

test('a failed cast gives no fish or XP, and the spring rod allows exactly one retry', () => {
  const v = play()
  v.pool(0)
  const saved = JSON.parse(v.save)
  fish(v.game)
  v.choose('The middle')
  assert.equal(v.dialog.title, 'Slipped away')
  assert.equal(v.game.s.fishing.xp, 0)
  assert.ok(!v.game.s.fishing.held.some(Boolean))
  saved.fishing.rod = true
  const rod = play(saved)
  fish(rod.game)
  rod.choose('The middle')
  assert.match(rod.dialog.body, /Try again/)
  rod.choose('The rocks')
  rod.choose('Give slack')
  assert.equal(rod.dialog.title, 'Slipped away')
  assert.ok(!rod.game.s.fishing.held.some(Boolean))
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
