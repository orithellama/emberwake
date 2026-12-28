import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { W, H, generate, layout, areaAt } from '../public/world.js'
import { walkable } from '../public/art/terrain.js'
import { worlds, relics, ending } from '../public/lore.js'
import {stacks,moveStack} from '../public/pack.js'
import {shipNames} from '../public/flight.js'

test('owned spacecraft and active hull survive reload, unknown hulls never become flyable',()=>{
  const ids=shipNames.map((_,i)=>i)
  for(const shipIndex of ids){
    const save=Object.assign(newGame(21),{fleet:[...ids,shipIndex,1.5,-1,'2',ids.length],shipIndex})
    const game=new Game(JSON.parse(JSON.stringify(save)))
    assert.deepEqual(game.s.fleet,ids)
    assert.equal(game.s.shipIndex,shipIndex)
  }
  for(const shipIndex of [2,'1',-1,ids.length]){
    const save=Object.assign(newGame(21),{fleet:[1],shipIndex})
    assert.equal(new Game(save).s.shipIndex,0)
  }
})

// Capture the same save notifications and choice callbacks as the UI. Reload
// from JSON so a surviving in-memory zone cannot hide a persistence bug.
function play(seed = 413,continent = true) {
  const session = {}
  function onEvent(type, value) {
    if (type === 'save') session.json = JSON.stringify(session.game.s)
    if (type === 'dialog') session.dialog = value
    if (type === 'panel') session.panel = value
  }
  session.game = new Game(newGame(seed,continent), onEvent)
  session.reload = () => (session.game = new Game(JSON.parse(session.json), onEvent))
  return session
}

function find(game, kind, condition = () => true) {
  const target = game.zone.objects.find(o => !o.gone && o.kind === kind && condition(o))
  assert.ok(target, `Missing ${kind} in ${game.zone.key}`)
  return target
}

// Place the player at the interaction point. Use the actual proximity selector,
// interaction, and area transitions for every object, including both portals.
function use(game, kind, condition) {
  const target = find(game, kind, condition)
  game.move(target.x, target.y + (target.exit ? -9 : 12))
  // A local walking past a resource may take precedence at the first approach.
  if(kind==='ore'&&game.nearby?.id!==target.id)game.move(target.x-10,target.y+10)
  assert.equal(game.nearby?.id, target.id, `Could not reach ${kind} in ${game.zone.key}`)
  game.use()
  if(kind==='tree'||kind==='ore'){
    for(let n=0;n<5&&!target.gone&&target.kind===kind;n++){
      for(let f=0;f<25;f++)game.tick(1/60)
      game.use()
    }
    if(kind==='tree')assert.equal(target.kind,'stump')
    else assert.ok(target.gone)
  }
  return target
}

function enter(game, kind) {
  game.jump(...game.goals[kind])
  use(game, kind)
  assert.equal(game.zone.inside, kind)
}

function solve(session, kind) {
  const game = session.game
  const puzzle = game.w[kind]
  use(game, 'shrine')
  assert.equal(session.dialog.body, puzzle.prompt)
  const before = game.s.xp
  session.dialog.buttons[(puzzle.answer + 1) % 3][1]()
  assert.ok(session.dialog.body.includes(puzzle.hint))
  assert.equal(game.s.xp, before)
  assert.ok(!game.p[kind])
  session.dialog.buttons[puzzle.answer][1]()
  assert.ok(game.p[kind])
}

test('division into islands is deterministic, seed-dependent and independent of visit order', () => {
  const points = [[0, 0], [1, 0], [-9, 3], [25, -42], [120, -9]]
  const visit = ([i, j]) => generate(456, 2, i, j)
  const first = points.map(visit)
  const reverse = [...points].reverse().map(visit)
  assert.deepEqual(first, reverse.reverse())
  assert.notDeepEqual(first[2].objects, generate(457, 2, ...points[2]).objects)
  const ids = first.flatMap(zone => zone.objects.map(o => o.id))
  assert.equal(new Set(ids).size, ids.length)
})

test('every realm has four distinct accessible landmarks, two seals and three different relics', () => {
  for (const seed of [0, 1, 413, 15729, 0xffffffff]) {
    const found = new Set()
    for (let r = 0; r < worlds.length; r++) {
      const routes = layout(seed, r)
      const places = Object.entries(routes)
      assert.equal(new Set(places.map(([, pos]) => pos.join(','))).size, 4)
      for (const [kind, [i, j]] of places) {
        assert.equal(Math.abs(i) + Math.abs(j), 1)
        assert.equal(areaAt(seed, r, i, j), kind)
      }
      const village = generate(seed, r, ...routes.village)
      assert.ok(village.objects.some(o => o.kind === 'letter'))
      const zones = [generate(seed, r)]
      for (const kind of ['cave', 'dungeon']) {
        const zone = generate(seed, r, ...routes[kind], kind)
        assert.ok(zone.objects.some(o => o.puzzle === kind))
        assert.ok(zone.objects.some(o => o.exit))
        assert.equal(zone.objects.some(o => o.boss), kind === 'dungeon')
        zones.push(zone)
      }
      for (const zone of zones) {
        for (const o of zone.objects) {
          assert.ok(walkable(o.x, o.y, zone.seed, zone.inside), `Offshore ${o.id}`)
          if (o.relic !== undefined) {
            assert.ok(relics[o.relic])
            found.add(o.relic)
          }
        }
      }
    }
    assert.equal(found.size, 12)
  }
})

test('bridges work in all directions, while void and interior edges block movement', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const g = play(413,false).game
    g.move(dx * (W / 2 - 5), dy * (H / 2 - 5))
    // At 240 Hz the last step on a bridge may be a fraction of a pixel.
    for (let step = 0; step < 24; step++) g.tick(1 / 240, dx, dy)
    assert.deepEqual([g.s.i, g.s.j], [dx, dy])
    assert.ok(g.s.x * dx + g.s.y * dy < 0)
    const pos = [g.s.x, g.s.y]
    g.move(265, 202)
    assert.deepEqual([g.s.x, g.s.y], pos)
    enter(g, 'cave')
    g.move(0, H / 2 + 5)
    assert.equal(g.zone.inside, 'cave')
    assert.equal(g.s.y, 85)
  }
})

test('a visit to either shrine before finding the letter keeps the seals closed', () => {
  const session = play()
  const g = session.game
  for (const kind of ['cave', 'dungeon']) {
    enter(g, kind)
    use(g, 'shrine')
    assert.ok(!session.dialog.buttons?.length)
    assert.ok(session.dialog.body.includes(g.w.village))
    assert.ok(!g.p[kind])
    assert.equal(g.goal()[2], 'letter')
    use(g, 'cave', o => o.exit)
  }
})

test('four-world campaign can be completed through interactions and restored after each boss', () => {
  const session = play()
  let g = session.game
  g.finish()
  assert.equal(g.s.ended, false)
  for (let r = 0; r < worlds.length; r++) {
    assert.equal(g.s.r, r)
    assert.equal(g.goal()[2], 'letter')
    use(g, 'chest')
    use(g, 'tree')
    use(g, 'ore')
    if (r === 0) {
      const bag = { ...g.s.bag }
      g.craft('warp')
      assert.deepEqual(g.s.bag, bag)
      assert.ok(!g.s.gear.warp)
    }
    g.warp(r + 1)
    assert.equal(g.s.r, r)
    g.jump(...g.goals.village)
    use(g, 'letter')
    assert.ok(session.dialog.body.includes(worlds[r].letter.body))
    assert.equal(g.goal()[2], 'cave')

    enter(g, 'dungeon')
    use(g, 'shrine')
    assert.ok(!g.p.dungeon)
    const guardian = find(g, 'guardian')
    assert.equal(guardian.max,[5500,12000,45000,100000][r])
    g.move(guardian.x, guardian.y + 12)
    g.attack()
    assert.equal(guardian.hp, guardian.max)
    use(g, 'cave', o => o.exit)
    assert.equal(g.s.inside, '')

    enter(g, 'cave')
    use(g, 'chest')
    solve(session, 'cave')
    assert.equal(g.goal()[2], 'dungeon')
    use(g, 'cave', o => o.exit)
    enter(g, 'dungeon')
    use(g, 'chest')
    solve(session, 'dungeon')
    assert.equal(g.goal()[2], 'guardian')
    g = session.reload()
    assert.equal(g.s.inside, 'dungeon')
    assert.ok(g.p.letter && g.p.cave && g.p.dungeon)
    const boss = find(g, 'guardian')
    g.move(boss.x, boss.y + 12)
    for (let step = 0; step < 30; step++) g.tick(1 / 60, 0, 0, true)
    assert.ok(boss.hp>0)
    g.hit(boss,boss.max*2,'sword')
    for(let step=0;step<60&&g.victory;step++)g.tick(1/60)
    assert.equal(session.dialog.title, worlds[r].sigil)
    g = session.reload()
    assert.ok(g.p.boss)
    assert.ok(!g.zone.objects.some(o => o.boss && !o.gone))
    use(g, 'cave', o => o.exit)
    g.jump(0, 0)
    if (r === 0) g.craft('warp')
    // Each stop now adds its own material stacks. Deposit spare equipment
    // and foreign harvests before boarding, using the real bank rules.
    g.jump(...g.goals.city,0,50,'room-bank')
    for(const item of stacks(g.s)){
      if(/^(gear:|raw)/.test(item.id))assert.ok(moveStack(g,item.id))
    }
    g.jump(0,0)
    assert.ok(g.s.gear.warp)
    use(g, 'ship')
    assert.equal(session.panel,'departure')
    g.board()
    assert.ok(g.zone.cabin)
    use(g, 'console', o=>o.station==='helm')
    assert.equal(session.panel, 'ship')
    if (r < worlds.length - 1) {
      g.leaveRoom()
      g.s.inOrbit=true
      g.warp(r + 1)
      delete g.s.inOrbit
      assert.equal(g.zone.type, 'harbor')
      assert.equal(g.s.hp, g.max)
    }
  }
  g.finish()
  assert.equal(session.dialog.body, ending)
  g = session.reload()
  assert.ok(g.s.ended)
  assert.equal(g.s.relics.length, 12)
  assert.ok(g.s.level > 1)
  assert.equal(g.target(), null)
  g.leaveRoom()
  g.s.inOrbit=true
  g.warp(0)
  assert.equal(g.s.r, 0)
  assert.ok(g.p.boss)
})

test('reloading preserves harvests, opened chests, equipment and placed camp without duplicating loot', () => {
  const session = play()
  let g = session.game
  const tree = use(g, 'tree')
  use(g, 'tree')
  const ore = use(g, 'ore')
  const chest = use(g, 'chest')
  g.craft('bow')
  g.craft('fire')
  const before = { ...g.s.bag }
  g = session.reload()
  assert.equal(g.zone.objects.find(o => o.id === tree.id).kind, 'stump')
  assert.ok(g.zone.objects.find(o => o.id === ore.id).gone)
  assert.ok(g.zone.objects.find(o => o.id === chest.id).v)
  assert.equal(g.zone.objects.filter(o => o.placed).length, 1)
  assert.ok(g.s.gear.bow)
  g.hot(6)
  assert.equal(g.s.slot, 6)
  g.craft('bow')
  g.craft('shield')
  assert.deepEqual(g.s.bag, before)
  assert.ok(!g.s.gear.shield)
  g.jump(3, -9)
  g.jump(0, 0)
  assert.equal(g.zone.objects.filter(o => o.placed).length, 1)
  g.move(chest.x, chest.y - 10)
  assert.equal(g.nearby.id, chest.id)
  g.use()
  assert.deepEqual(g.s.bag, before)
  assert.equal(g.s.relics.length, 1)
})

test('camp checkpoint revives the player after lethal damage with the inventory intact', () => {
  const session = play()
  const g = session.game
  use(g, 'tree')
  g.jump(...g.goals.city)
  g.craft('fire')
  const camp = g.s.respawn
  g.jump(0, 0)
  const foe = find(g, 'slime')
  const inventory = { ...g.s.bag }
  g.move(foe.x, foe.y)
  g.s.hp = 1
  for (let i = 0; i < 120 && g.zone.type === 'harbor'; i++) g.tick(1 / 60)
  const restored = session.reload()
  assert.equal(restored.zone.type, 'city')
  assert.deepEqual([restored.s.x, restored.s.y], [camp.x, camp.y])
  assert.deepEqual(restored.s.bag, inventory)
  assert.equal(restored.s.hp, restored.max)
})

test('both market stall and merchant open trade, while the smith opens the forge', () => {
  const session = play()
  const g = session.game
  g.jump(...g.goals.city)
  use(g, 'market')
  assert.equal(session.panel, 'trade')
  session.panel = null
  use(g, 'villager', o => o.merchant)
  assert.equal(session.panel, 'trade')
  use(g, 'villager', o => o.smith)
  assert.equal(session.panel, 'craft')
})
