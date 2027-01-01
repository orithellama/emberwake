import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { buildEstate, populateEstate, collectEstate, setReturn } from '../public/homestead.js'
import { monsters, zoneKey } from '../public/world.js'
import { buyDeed, resettle, openSite, estateRegion } from './estate-fixtures.js'

function begin(stage) {
  const g = new Game(newGame(413))
  Object.assign(g.s.bag,{wood:200,ore:100,coin:300})
  openSite(g)
  if(stage)resettle(g,stage)
  else buyDeed(g)
  g.s.x=-190
  return g
}
const plots = [
  ['house',-190,-120],['well',110,-120],['garden',210,-120],['market',-190,-30],['forge',-90,-30],
  ['bakery',110,-30],['inn',210,-30],['chapel',-190,60],['library',-90,60],['guild',10,60],
]
function build(g,n) {
  const [kind,x,y] = plots[n]
  Object.assign(g.s,{x,y})
  assert.equal(buildEstate(g,kind),'',kind)
}
const structures = g => g.zone.objects.filter(o=>o.estate && o.kind !== 'villager')
const reload = g => {
  const next = new Game(JSON.parse(JSON.stringify(g.s)))
  populateEstate(next.s,next.zone)
  return next
}

test('founding an estate spends supplies once and preserves its doorstep, citizens and fast travel', () => {
  const g = begin()
  const before = g.s.professions.construction
  build(g,0)
  assert.deepEqual([g.s.bag.wood,g.s.bag.ore,g.s.bag.coin],[194,98,290])
  assert.equal(g.s.professions.construction,before+32*15)
  assert.equal(g.s.skill.craft,0)
  const house = g.zone.objects.find(o=>o.kind==='house')
  assert.ok(house.doorway && house.y<g.s.y)
  assert.equal(g.s.respawn.x,house.x)
  assert.ok(g.s.waystones[g.zone.key])
  assert.match(buildEstate(g,'house'),/Already/)
  assert.equal(g.s.bag.coin,290)
  const again = reload(g)
  assert.deepEqual(structures(again),structures(g))
  assert.equal(again.zone.objects.filter(o=>o.resident).length,1)
  assert.ok(!again.zone.objects.some(o=>monsters.includes(o.kind) && !o.gone))
  again.move(house.x,house.y+21)
  again.use()
  assert.equal(again.s.inside,'room-house')
  again.leaveRoom()
  assert.equal(again.s.x,house.x)
  assert.equal(again.s.y,house.y+21)
})

test('protected regions, water, interiors, plot collisions and missing supplies leave the wallet intact', () => {
  const g = begin()
  const bag = {...g.s.bag}
  for (const [i,j,x,y,inside] of [[0,0,0,-42],[4,0,-17,80],[-1,0,0,50,'room-house'],g.goals.city,g.goals.dungeon]) {
    g.jump(i,j,x,y,inside)
    assert.ok(buildEstate(g,'house'))
  }
  openSite(g,-190)
  assert.ok(buildEstate(g,'garden'))
  assert.ok(buildEstate(g,'__proto__'))
  assert.deepEqual(g.s.bag,bag)
  g.s.bag.ore = 1
  assert.match(buildEstate(g,'house'),/supplies/)
  assert.equal(g.s.bag.wood,bag.wood)
  g.s.bag.ore = 8
  build(g,0)
  g.s.x = g.s.estates[0].plots[0].x
  assert.ok(buildEstate(g,'well'))
  assert.ok(buildEstate(g,'inn'))
  assert.equal(g.s.estates[0].plots.length,1)
})

test('full settlement earns per building with a four-cycle cap, local collection and no duplicate payouts', () => {
  const g = begin('Town')
  for (let n=0;n<plots.length;n++) build(g,n)
  assert.equal(g.zone.objects.filter(o=>o.resident).length,10)
  assert.equal(new Set(structures(g).map(o=>o.id)).size,structures(g).length)
  assert.deepEqual(collectEstate(g),{})
  g.s.minutes += 1440
  assert.deepEqual(collectEstate(g),{},'Sleeping a day cannot mint a delivery')
  g.s.workMinutes += 360
  const earnings = {coin:12,ore:1,flower:2,shroom:2,potion:1,crystal:1}
  g.jump(0,0)
  assert.deepEqual(collectEstate(g),{})
  g.travel(g.s.waystones[zoneKey(0,...estateRegion)])
  assert.deepEqual(collectEstate(g),earnings)
  const again = reload(g)
  assert.deepEqual(collectEstate(again),{})
  again.s.workMinutes += 360*99+350
  const coin = again.s.bag.coin
  assert.equal(collectEstate(again).coin,48)
  assert.equal(again.s.bag.coin,coin+48)
  again.s.workMinutes += 10
  assert.deepEqual(collectEstate(again),earnings)
})

test('checkpoints select a real home, crafted camp or ship and reject malformed camp addresses', () => {
  const g = begin()
  build(g,0)
  const home = {...g.s.respawn}
  g.jump(...g.goals.cave,0,88,'cave')
  g.craft('fire')
  const key = g.zone.key
  assert.ok(setReturn(g,'ship'))
  assert.equal(g.s.respawn,null)
  assert.ok(setReturn(g,key))
  assert.equal(g.s.respawn.inside,'cave')
  g.s.camps['0:0:1:room-house'] = {x:0,y:0}
  assert.equal(setReturn(g,'0:0:1:room-house'),false)
  assert.equal(g.s.respawn.inside,'cave')
  assert.ok(setReturn(g,'home'))
  g.fallen = .01
  g.tick(.1)
  for (const k of Object.keys(home)) assert.equal(g.s[k],home[k])
})

test('imported plots lose arbitrary properties and cannot install objects in protected areas', () => {
  const g = begin()
  build(g,0)
  const t = g.s.estates[0]
  t.name = '<img src=x>'
  t.plots[0].boss = true
  t.plots.push({kind:'__proto__'}, {kind:'constructor'}, {kind:'guardian',x:10,y:15},
    {kind:'well',x:1e12,y:0}, {kind:'well',x:0,y:'80'}, ...Array(200).fill(t.plots[0]))
  const next = reload(g)
  assert.ok(!next.s.estates[0].name.includes('<'))
  assert.equal(next.s.estates[0].plots.length,1)
  assert.equal(next.s.estates[0].plots[0].boss,undefined)
  assert.ok(!next.zone.objects.some(o=>o.boss))
  next.s.estates[0].i = 0
  next.s.estates[0].j = 0
  assert.equal(reload(next).s.estates[0],undefined)
})
