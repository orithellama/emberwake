import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { dropGear, equip, forge, gearCount, gearInfo, initGear, salvage, stats } from '../public/gear.js'

const designs = Array.from({ length: gearCount }, (_, id) => gearInfo(id))
function setup(seed = 317) {
  const game = new Game(newGame(seed))
  initGear(game.s)
  return game
}

test('catalogue has thousands of named designs across all seven slots and four realms', () => {
  const names = new Set(designs.map(o => o.name))
  const effects = new Set(designs.map(o => JSON.stringify(Object.entries(o.bonus).sort())))
  assert.equal(names.size, 3360)
  assert.ok(effects.size > 1000)
  for (const slot of ['sword', 'gun', 'staff', 'armor', 'charm', 'pick', 'axe']) {
    const items = designs.filter(o => o.slot === slot)
    assert.equal(new Set(items.map(o => o.material)).size, 12)
    assert.equal(new Set(items.map(o => o.rarity)).size, 5)
    assert.equal(new Set(items.map(o => o.realm)).size, 4)
  }
})

test('realm materials and guaranteed chest and guardian drops survive save and resume', () => {
  const g = setup()
  for (let r = 0; r < 4; r++) {
    g.s.r = r
    const stock = g.s.armory.stock
    dropGear(g.s, 'tree')
    dropGear(g.s, 'ore')
    assert.deepEqual(stock.slice(r * 3, r * 3 + 3), [1, 1, 0])
    for (const source of ['guardian', 'chest']) {
      const count = () => g.s.armory.owned.reduce((sum, item) => sum + item.count, 0)
      const before = count()
      const message = dropGear(g.s, source)
      const newest = gearInfo(g.s.armory.owned[0].id)
      assert.equal(count(), before + 1)
      assert.equal(newest.realm, r)
      assert.ok(message.includes(newest.name))
      if (source === 'guardian') assert.ok(newest.tier >= 2)
    }
  }
  const loaded = JSON.parse(JSON.stringify(g.s))
  initGear(loaded)
  const actions = ['monster', 'chest', 'ore', 'tree', 'monster', 'guardian']
  assert.deepEqual(actions.map(action => dropGear(g.s, action)), actions.map(action => dropGear(loaded, action)))
  assert.deepEqual(loaded.armory, g.s.armory)
})

test('forging and wielding require the right level, resources and ownership', () => {
  const game = setup()
  const s = game.s, a = s.armory
  const item = designs.find(o => o.rarity === 'Legendary' && o.slot === 'gun' && o.realm === 3)
  s.bag.coin = 500
  s.bag.crystal = 50
  a.stock[item.material] = 50
  const before = structuredClone(s)
  assert.equal(forge(game, item.id), false)
  assert.deepEqual(s, before)
  s.level = item.level
  assert.equal(equip(game, item.id), false)
  a.stock[item.material] = 0
  assert.equal(forge(game, item.id), false)
  assert.equal(s.bag.coin, before.bag.coin)
  a.stock[item.material] = 50
  assert.equal(forge(game, item.id), false)
  Object.assign(s.drops,{resin:2,pearl:1,starheart:1})
  assert.equal(forge(game, item.id), true)
  assert.equal(s.drops.pearl+s.drops.starheart+s.drops.resin,0)
  assert.ok(a.stock[item.material] < 50)
  assert.ok(s.bag.coin < before.bag.coin)
  assert.ok(s.bag.crystal < before.bag.crystal)
  assert.ok(s.skill.craft > before.skill.craft)
  assert.equal(stats(s).gun, 0)
  s.level--
  assert.equal(equip(game, item.id), false)
  s.level++
  assert.ok(equip(game, item.id))
  assert.ok(stats(s).gun > 0)
})

test('switching gear replaces the old bonus, duplicate salvage never destroys equipped gear', () => {
  const g = setup()
  const a = g.s.armory
  const [first, second] = designs.filter(o => o.level === 1 && o.slot === 'sword')
  a.stock[first.material] = 3
  for (const item of [first, first, second]) assert.ok(forge(g, item.id))
  assert.ok(equip(g, first.id))
  assert.ok(salvage(g, first.id))
  assert.equal(salvage(g, first.id), false)
  assert.equal(stats(g.s).attack, first.bonus.attack)
  assert.ok(equip(g, second.id))
  assert.equal(stats(g.s).attack, second.bonus.attack)
  assert.ok(salvage(g, first.id))
  assert.equal(a.stock[first.material], 2)
  assert.ok(equip(g, second.id))
  assert.equal(stats(g.s).attack, 0)
})

test('save imports discard bad IDs, injected bonuses and ineligible gear', () => {
  const g = setup()
  const item = designs.find(o => o.level === 1 && o.slot === 'axe')
  const locked = designs.find(o => o.level > 1 && o.slot === 'pick')
  g.s.armory = {
    owned: [{ id: item.id, count: 1, bonus: { wood: 200 } }, { id: -1, count: 5 }, { id: locked.id, count: 1 }],
    stock: [null, 8, -9], equipped: { axe: item.id, pick: locked.id, staff: item.id, sword: 999999 },
  }
  const a = initGear(g.s)
  assert.equal(a.owned.length, 2)
  assert.deepEqual(a.equipped, { axe: item.id })
  assert.deepEqual(a.stock.slice(0, 3), [0, 8, 0])
  assert.equal(stats(g.s).wood, item.bonus.wood)
  assert.equal(stats(g.s).ore, 0)
})

test('full defensive loadout reaches the mitigation cap and still improves both harvest tools', () => {
  const g = setup()
  g.s.level = 20
  const a = g.s.armory
  for (const item of designs.filter(o => o.realm === 2 && o.tier === 4 && o.rune === 3 && o.material === 7)) {
    a.owned.push({ id: item.id, count: 1 })
    equip(g, item.id)
  }
  const total = stats(g.s)
  assert.equal(total.defense, .45)
  assert.ok(total.wood > 0 && total.ore > 0)
  assert.ok(total.attack > 0 && total.gun > 0 && total.magic > 0)
})
