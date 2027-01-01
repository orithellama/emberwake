import assert from 'node:assert/strict'
import test from 'node:test'
import {train} from '../public/professions.js'
import { discover, fieldbook, fieldbookData } from '../public/wilds.js'

const kinds = ['caravan', 'observatory', 'shipwreck', 'sanctuary', 'graveyard', 'oasis', 'watchpost', 'fair']
function visit(seed = 41) {
  return {
    s: { seed, hp: 15, xp: 0, skill: {}, professions:{marksmanship:6}, bag: {}, fishing: { xp: 0 }, mastery: { sword: 3, gun: 8, staff: 0 } },
    max: 50,
    emit(type) { if (type === 'save') this.snapshot = JSON.stringify(this.s) },
    heal(n) { this.s.hp += n },
    gain(item, n) { this.s.bag[item] = (this.s.bag[item] ?? 0) + n },
    sound() {},
    train(id,n) { return train(this.s,id,n) },
    xp(n, skill) {
      this.s.xp += n
      if (skill) this.s.skill[skill] = (this.s.skill[skill] || 0) + n
    },
    dialog(title, text, buttons) { this.scene = { title, text, buttons } },
    choose(label) { this.scene.buttons.find(([name]) => name.startsWith(label))[1]() },
  }
}

test('all seeded site puzzles offer one free solution and two retry hints', () => {
  for (const kind of kinds) for (const seed of [0, 27, 907, 57941, 0xffffffff]) {
    const o = { id: '2:14:11:#3', encounter: kind }
    let solutions = 0
    for (let choice = 0; choice < 3; choice++) {
      const g = visit(seed)
      discover(g, o)
      g.choose('Take a look')
      const { text, buttons } = g.scene
      assert.equal(new Set(buttons.map(b => b[0])).size, 3)
      buttons[choice][1]()
      if (g.s.discoveries[o.id]) {
        solutions++
        assert.ok(Object.keys(g.s.bag).length > 0)
        assert.equal(g.s.xp, 16)
        assert.equal(g.s.discoveries[o.id].kind, kind)
        assert.deepEqual(JSON.parse(g.snapshot), g.s)
      } else {
        assert.ok(g.scene.text.includes(text) && g.scene.text.length > text.length)
        assert.equal(g.s.xp, 0)
        assert.deepEqual(g.s.bag, {})
      }
    }
    assert.equal(solutions, 1, kind)
  }
})

test('skill shortcuts pay once per site and survive a reload', () => {
  const g = visit()
  const o = { id: '4:9', encounter: 'oasis' }
  g.s.fishing.xp = 47
  discover(g, o)
  assert.ok(!g.scene.buttons.some(([name]) => name.includes('+10 crowns')))
  g.s.fishing.xp = 48
  discover(g, o)
  const shortcut = g.scene.buttons.find(([name]) => name.includes('+10 crowns'))[1]
  shortcut()
  shortcut()
  assert.equal(g.s.bag.coin, 10)
  assert.equal(g.s.fishing.xp, 64)
  assert.equal(g.s.hp, g.max)
  g.s = JSON.parse(g.snapshot)
  discover(g, o)
  assert.ok(g.scene.text.includes('Discovery complete'))
  assert.deepEqual(g.s, JSON.parse(g.snapshot))
})

test('the letter and permanent mastery reward require all eight kinds, including after reload', () => {
  const g = visit()
  g.s.skill = { wood: 48, ore: 48, combat: 48, fire: 48, craft: 48, gather: 48 }
  g.s.fishing.xp = 48
  const panel=[]
  fieldbook({...g,emit:(...args)=>panel.push(args)})
  assert.deepEqual(panel,[['panel','fieldbook']])
  assert.match(fieldbookData(g).title, /0\/8/)
  for (const [id, encounter] of [...kinds.slice(0, 7), 'caravan', 'fair', 'fair'].entries()) {
    discover(g, { id: 'road-' + id, encounter })
    g.scene.buttons.find(([name]) => name.includes('+10 crowns'))[1]()
    g.s = JSON.parse(g.snapshot)
    if (id === 7) {
      assert.match(fieldbookData(g).title, /7\/8/)
      assert.deepEqual(g.s.mastery, { sword: 3, gun: 8, staff: 0 })
      assert.equal(g.s.professions.marksmanship,6)
    }
  }
  assert.match(fieldbookData(g).title, /8\/8/)
  assert.match(fieldbookData(g).text, /All my love, Nell/)
  assert.deepEqual(g.s.mastery, { sword: 27, gun: 32, staff: 24 })
  assert.equal(g.s.professions.marksmanship,30)
})
