import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { weather } from '../public/climate.js'
import { roam } from '../public/town.js'
import { mixBait, paintCompanions, tame, tickCompanions, wildlifeNear } from '../public/companions.js'
import { townSprite } from '../public/art/town-life.js'
import { townscape } from '../public/art/townscape.js'
import { room } from '../public/art/rooms.js'

function forecast(s, minutes, condition = 'clear') {
  s.minutes = minutes
  for (s.seed = 1; s.seed < 500; s.seed++) if (weather(s) === condition) return
  assert.fail('No matching forecast')
}

test('residents haggle in pairs, pack at dusk, eat supper and stay put overnight', () => {
  const market = { kind: 'market', x: 0, y: 0 }
  const trader = { kind: 'villager', merchant: true, x: 32, y: 18 }
  const pair = [1, 2].map(resident => ({ kind: 'villager', resident, x: -25, y: 32 }))
  const calls = []
  const g = {
    s: { x: 0, y: 120, i: 2, j: 0, r: 0 }, time: 0,
    zone: { seed: 84, continent: true, objects: [market, trader, ...pair, { kind: 'house', x: -50, y: -15 }] },
    pop(e, line) { calls.push([e, line]) }
  }
  const pass = seconds => {
    for (let i = 0; i < seconds * 20; i++) {
      g.time += .05
      for (const person of pair) roam(g, person, .05)
    }
  }
  forecast(g.s, 730)
  pass(4)
  assert.equal(calls.length, 2)
  assert.notEqual(calls[0][0], calls[1][0])
  assert.ok(pair.every(e => e.bargaining))
  for (const [minute, activity] of [[1051, 'Packing up'], [1120, 'Supper'], [1280, 'Resting']]) {
    forecast(g.s, minute)
    pass(12)
    assert.ok(pair.every(e => !e.bargaining && e.activity === activity))
  }
  const positions = () => pair.map(o => [o.x, o.y])
  const sleeping = positions()
  forecast(g.s, 1330)
  pass(20)
  assert.deepEqual(positions(), sleeping)
  assert.deepEqual([trader.x, trader.y], [32, 18])
})

function canvasStub(t) {
  const previous = globalThis.document
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document })
  let marks = 0
  const g = {
    drawImage() {}, fillRect() { marks++ }, save() {}, restore() {},
    createImageData(w, h) { return { data: new Uint8ClampedArray(4 * w * h) } },
    putImageData() {}
  }
  globalThis.document = { createElement: () => ({ getContext: () => g }) }
  return { g, marks: () => marks }
}

test('an eleven-resident town has two lunch shifts at its single market', () => {
  const people = Array.from({ length: 11 }, (_, i) => ({
    kind: 'villager', resident: 1 + i % 7, x: i * 10, y: 80
  }))
  const g = {
    s: { x: -200, y: -150, i: 2, j: 0, r: 0 }, time: 0,
    zone: { seed: 8, continent: true, objects: [...people, { kind: 'market', x: 0, y: 0 }] }
  }
  const lunch = minutes => {
    forecast(g.s, minutes)
    people.forEach(e => roam(g, e, .05))
    return people.filter(e => e.activity === 'At market')
  }
  assert.deepEqual(lunch(730), people.slice(0, 6))
  assert.deepEqual(lunch(790), people.slice(6))
})

test('dusk shutters and actor props reuse the original sprite cache and leave daytime markets clear', t => {
  const { marks } = canvasStub(t)
  const game = { s: { minutes: 800 } }, market = { kind: 'market' }
  const image = { width: 61, height: 53 }
  assert.equal(townSprite(image, market, game, 0), image)
  game.s.minutes = 1060
  const half = townSprite(image, market, game, 0)
  game.s.minutes = 1080
  const closed = townSprite(image, market, game, 0)
  assert.notEqual(half, closed)
  assert.equal(closed.width, image.width)
  const before = marks()
  assert.equal(townSprite(image, market, game, 0), closed)
  assert.equal(marks(), before)
  const person = { kind: 'villager', activity: 'Tending beds' }
  const base = { width: 24, height: 30 }
  assert.notEqual(townSprite(base, person, game, 0), base)
  person.walking = true
  assert.equal(townSprite(base, person, game, 0), base)
  person.activity = 'Sheltering'
  assert.notEqual(townSprite(base, person, game, 0), base)
  for (let f = 0; f < 4; f++) {
    for (const prop of ['inn', 'bakery', 'library', 'guild', 'garden', 'fence']) {
      assert.ok(townscape(prop, f, f, f).width > 0)
    }
    assert.equal(room('inn', f, f).width, 342)
  }
})

test('idle pets scratch, play, doze and shake off rain while staying ready to travel', t => {
  const { g: ctx, marks } = canvasStub(t)
  const game = new Game(newGame(21))
  game.jump(2,0,0,0)
  game.train('hunting',48)
  const s = game.s, fox = wildlifeNear(game)
  s.x = fox.x
  s.y = fox.y
  s.bag.flower = 2
  mixBait(game)
  mixBait(game)
  assert.ok(tame(game, 'fox'))
  function pose(time, expected) {
    game.time = time
    tickCompanions(game, .05)
    assert.equal(game.trailPet.animation, expected)
    const before = marks()
    paintCompanions(ctx, game, 0, 0)
    assert.ok(marks() > before)
  }
  pose(0, '')
  pose(3, 'scratch')
  pose(7, 'play')
  pose(24, 'sleep')
  game.walking = true
  pose(25, '')
  game.walking = false
  forecast(s, 600, 'rain')
  pose(26.5, 'shake')
  assert.equal(s.companions.roster[0].animation, undefined)
})
