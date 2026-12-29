import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { contract, contractNote } from '../public/contracts.js'

function visit(realm) {
  const session = {}
  function emit(type, value) {
    if (type === 'save') session.json = JSON.stringify(session.game.s)
    if (type === 'dialog') session.dialog = value
  }
  session.game = new Game(newGame(834), emit)
  session.game.jump(0, 0, 0, 0, '', realm)
  session.talk = () => {
    const g = session.game
    g.jump(...g.goals.village)
    contract(g)
    return session.dialog
  }
  session.reload = () => (session.game = new Game(JSON.parse(session.json), emit))
  return session
}

test('supplies are only taken at handoff, and a duplicate click or reload cannot grant a second reward', () => {
  const v = visit(0)
  const g = v.game
  v.talk().buttons[1][1]()
  assert.ok(!g.p.job)
  v.talk().buttons[0][1]()
  assert.ok(!v.talk().buttons)
  g.gain('shroom', 1)
  g.gain('flower', 2)
  const deliver = v.talk().buttons[0][1]
  assert.equal(g.s.bag.shroom, 4)
  const before = g.s.bag.coin
  deliver()
  deliver()
  const saved = v.reload()
  assert.equal(saved.s.bag.shroom, 0)
  assert.equal(saved.s.bag.flower, 0)
  assert.equal(saved.s.bag.coin - before, 18)
  assert.equal(saved.s.skill.gather, 24)
  assert.match(contractNote(saved), /Complete/)
  assert.ok(!v.talk().buttons)
  assert.ok(!saved.p.letter)
})

test('patrol counts only defeats since accepting, even after reloading or leaving the realm', () => {
  const v = visit(1)
  v.game.s.kills = 10
  v.talk().buttons[0][1]()
  const g = v.reload()
  assert.match(contractNote(g), /0\/4/)
  g.s.kills += 3
  assert.ok(!v.talk().buttons)
  g.jump(0, 0, 0, 0, '', 0)
  assert.ok(!g.p.job)
  g.s.kills++
  g.jump(0, 0, 0, 0, '', 1)
  const before = g.s.bag.potion
  v.talk().buttons[0][1]()
  assert.equal(g.s.bag.potion, before + 2)
})

test('only campfires crafted inside the two Highmere interiors count', () => {
  const v = visit(2)
  const g = v.game
  g.gain('wood', 6)
  g.jump(...g.goals.cave, 0, 85, 'cave')
  g.craft('fire')
  v.talk().buttons[0][1]()
  g.jump(...g.goals.dungeon)
  g.craft('fire')
  assert.ok(!v.talk().buttons)
  g.jump(...g.goals.dungeon, 0, 85, 'dungeon')
  g.craft('fire')
  v.reload()
  v.talk().buttons[0][1]()
  assert.ok(v.game.p.job.done)
  assert.ok(!v.game.p.dungeon)
})

test('a previously collected house key can be shown without losing the collectible', () => {
  const v = visit(3)
  const g = v.game
  g.jump(...g.goals.dungeon, 0, 85, 'dungeon')
  const chest = g.zone.objects.find(o => o.kind === 'chest')
  g.move(chest.x, chest.y + 12)
  g.use()
  const before = [...g.s.relics]
  assert.equal(before.length, 1)
  v.talk().buttons[0][1]()
  v.dialog.buttons[0][1]()
  assert.ok(g.p.job.done)
  assert.deepEqual(g.s.relics, before)
})
