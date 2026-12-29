import test from 'node:test'
import assert from 'node:assert/strict'
import { roam, talk } from '../public/town.js'
import { weather } from '../public/climate.js'
import { distance } from '../public/world.js'

function villager(resident, x, y) {
  return { kind: 'villager', resident, homeX: x, homeY: y, x, y }
}

function town(...objects) {
  const s = { x: 251, y: 189, r: 0, i: 1, j: 3, minutes: 480, seed: 1 }
  return {
    s, p: {}, w: { village: 'Sporewick' }, zone: { objects, seed: 84, continent: true },
    calls: [], time: 0, xpTotal: 0, saves: 0,
    pop(e, text) { this.calls.push({ e, text }) },
    xp(n) { this.xpTotal += n },
    emit(type) { if (type === 'save') this.saves++ },
    dialog(title, text, buttons) { this.menu = { title, text, buttons } },
    choose(label) { this.menu.buttons.find(([name]) => name === label)[1]() },
    setTime(minutes, condition) {
      s.minutes = minutes
      for (s.seed = 1; s.seed < 500; s.seed++) if (weather(s) === condition) return
      assert.fail('No seed met the forecast')
    },
    tick() {
      this.time += .05
      for (const o of objects) if (o.resident) roam(this, o, .05)
    },
  }
}

test('daily schedules distinguish professions, night duty and shelter in rain', () => {
  const worker = villager(1, 0, 0), guard = villager(4, 80, 10)
  const house = { kind: 'house', x: -110, y: -30 }
  const g = town(worker, guard, house, { kind: 'fire', x: -30, y: 0 })
  g.setTime(510, 'clear')
  g.tick()
  assert.equal(worker.activity, 'Blowing glass')
  assert.equal(guard.activity, 'On patrol')
  g.setTime(733, 'clear')
  g.tick()
  assert.equal(worker.activity, 'At market')
  g.setTime(1350, 'clear')
  g.tick()
  assert.equal(worker.activity, 'Resting')
  assert.equal(guard.activity, 'Night watch')
  g.setTime(1540, 'rain')
  for (let n = 0; n < 180; n++) g.tick()
  for (const e of [guard, worker]) {
    assert.equal(e.activity, 'Sheltering')
    assert.ok(distance(e, house) < 48)
  }
})

test('a gardener walks around a solid building to reach the flower bed', () => {
  const e = villager(3, -95, 0)
  const g = town(e, { kind: 'tower', x: 0, y: 0 }, { kind: 'flower', x: 85, y: 0 })
  g.setTime(490, 'clear')
  for (let n = 0; n < 400; n++) {
    g.tick()
    assert.ok(Math.hypot(e.x, (e.y + 7) * 1.6) >= 23)
  }
  assert.ok(e.x > 52)
  assert.equal(e.walking, false)
})

test('residents turn toward a visiting hero, stop walking and share a chatter cooldown', () => {
  const e = villager(1, 0, 0), other = villager(7, 5, 10)
  const g = town(e, other, { kind: 'fire', x: 95, y: 0 })
  g.setTime(480, 'clear')
  Object.assign(g.s, { x: 10, y: 0 })
  g.tick()
  assert.equal(e.facing, 1)
  assert.equal(e.walking, false)
  g.s.x = -9
  for (let n = 0; n < 90; n++) g.tick()
  assert.equal(g.calls.length, 1)
  assert.equal(e.facing, 3)
  assert.equal(e.x, 0)
  g.s.x = -115
  g.tick()
  assert.ok(e.walking)
})

test('dialogue follows friendships, local quest progress and individual memories of Nell', () => {
  const e = villager(4, 0, 0)
  const g = town(e)
  g.setTime(490, 'clear')
  talk(g, e)
  assert.equal(g.saves, 1)
  assert.equal(g.xpTotal, 3)
  g.choose('About Nell')
  assert.match(g.menu.text, /Sporewick/)
  g.choose('Ask more')
  g.choose('Any advice?')
  const tip = g.menu.text
  g.choose('Another tip')
  assert.notEqual(g.menu.text, tip)
  g.p.letter = true
  g.p.boss = true
  talk(g, e)
  assert.match(g.menu.text, /guardian fall/)
  g.choose('About Nell')
  assert.doesNotMatch(g.menu.text, /Sporewick/)
  assert.match(g.menu.text, /slime/)
  assert.equal(g.saves, 1)
  assert.equal(g.xpTotal, 3)
})
