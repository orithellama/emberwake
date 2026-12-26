import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { service } from '../public/services.js'

function visit(save = newGame(241)) {
  const ui = {}
  const g = new Game(save, (type, value) => {
    ui[type] = type === 'save' ? JSON.stringify(g.s) : value
  })
  g.visit = (kind,...choices) => {
    service(g,kind)
    for (const choice of choices) {
      const button = ui.dialog.buttons.find(([label]) => label.startsWith(choice))
      assert.ok(button, choice+' missing in '+ui.dialog.title)
      button[1]()
    }
    return ui.dialog
  }
  g.ui = ui
  return g
}

test('supper respects full health, sleep advances to the next morning without moving', () => {
  const g = visit(), s = g.s
  g.visit('inn','Supper')
  assert.equal(s.bag.coin,24)
  Object.assign(s,{hp:10,inside:'room-inn',x:24,y:-14,minutes:288.75})
  g.visit('inn','Supper')
  assert.equal(s.hp,32)
  const sleep = g.visit('inn').buttons.find(([label])=>label.startsWith('Sleep'))[1]
  sleep()
  sleep()
  assert.equal(s.bag.coin,12)
  assert.equal(s.minutes,360)
  assert.equal(s.hp,g.max)
  g.visit('inn','Sleep')
  assert.equal(s.minutes,1800)
  assert.deepEqual([s.i,s.j,s.x,s.y,s.inside],[0,0,24,-14,'room-inn'])
  g.visit('inn','Sleep')
  assert.equal(s.minutes,1800)
  assert.equal(s.bag.coin,4)
})

test('blessings replace each other, exchange all required items and expire after two hours', () => {
  const g = visit(), s = g.s
  g.visit('forge','Keen')
  assert.equal(s.bag.coin,24)
  assert.ok(!s.blessing)
  g.visit('forge','Forge gear')
  assert.equal(g.ui.panel,'armory')
  s.bag.ore = 1
  const normal = g.damage('sword')
  g.visit('forge','Keen')
  assert.deepEqual(s.blessing,{name:'Keen edge',until:600,attack:3})
  assert.equal(g.damage('sword'),normal+3)
  assert.equal(s.bag.coin,17)
  assert.equal(s.bag.ore,0)
  s.minutes += 8
  assert.match(g.visit('chapel','Bell ward').body,/10%/)
  assert.deepEqual(s.blessing,{name:'Bell ward',until:608,defense:.1})
  assert.equal(g.damage('sword'),normal)
  assert.equal(s.bag.crystal,1)
  g.visit('bakery','Moon bun')
  assert.deepEqual(s.blessing,{name:'Moon bun',until:608,speed:1.15})
  assert.equal(s.bag.coin,10)
  s.minutes = 608
  assert.equal(g.blessing,null)
})

test('neighboring households have different residents and remember favors at the right address', () => {
  const g = visit()
  g.jump(...g.goals.city)
  const [a,b] = g.zone.objects.filter(o => o.kind === 'house')
  function knock(door) {
    g.move(door.x,door.y+21)
    g.use()
    assert.equal(g.s.inside,'room-house')
    const resident = g.zone.objects.find(o => o.service === 'house')
    g.move(resident.x,resident.y+14)
    g.use()
    return g.ui.dialog
  }
  Object.assign(g.s.bag,{wood:8,ore:8,flower:8,shroom:8})
  const first = knock(a)
  first.buttons[0][1]()
  assert.equal(g.s.bag.coin,44)
  g.leaveRoom()
  const next = knock(b)
  assert.notEqual(first.title,next.title)
  assert.notEqual(first.body,next.body)
  assert.match(next.buttons[0][0],/^Give/)
  g.leaveRoom()
  assert.equal(knock(a).buttons.length,1)
})

test('bakery buys one daily order and stows purchased food in the meal pack', () => {
  const g = visit(), s = g.s
  s.bag.flower = 2
  s.bag.shroom = 5
  g.visit('bakery','Kitchen order','Deliver')
  g.visit('bakery','Kitchen order')
  assert.deepEqual([s.bag.flower,s.bag.shroom,s.bag.coin,s.fishing.cooking],[1,3,38,12])
  g.visit('bakery','Pack glow')
  const reloaded = visit(JSON.parse(g.ui.save))
  assert.equal(reloaded.s.fishing.meals[4],1)
  assert.equal(reloaded.s.bag.coin,26)
  reloaded.s.minutes += 1440
  reloaded.visit('bakery','Kitchen order','Deliver')
  assert.equal(reloaded.s.fishing.cooking,24)
})

test('guild tracks kills after signup across saves, pays once and teaches a chosen weapon', () => {
  const first = visit()
  first.s.kills = 18
  first.visit('guild','Sign patrol')
  const g = visit(JSON.parse(first.ui.save)), s = g.s
  s.kills += 3
  g.visit('guild','Report')
  assert.equal(s.bag.coin,24)
  s.kills++
  g.visit('guild','Report')
  g.visit('guild','Patrol complete')
  assert.equal(s.bag.coin,54)
  assert.equal(s.skill.combat,24)
  g.visit('guild','Train','Arc staff')
  g.visit('guild','Train')
  assert.deepEqual(s.mastery,{sword:0,gun:0,staff:24})
  assert.equal(s.bag.coin,36)
})

test('library hints allow retries, daily rewards persist and tower directions set a chart pin', () => {
  const g = visit()
  assert.match(g.visit('library','Daily','A tree','A book').body,/aether/)
  const after = visit(JSON.parse(g.ui.save))
  after.visit('library','Prize claimed')
  assert.equal(after.s.bag.crystal,3)
  after.visit('tower','Echo Cavern')
  const [i,j] = after.goals.cave
  assert.deepEqual(after.s.pin,{r:0,i,j})
  assert.equal(after.s.i,0)
  assert.equal(after.s.j,0)
})

test('outdoor sites, household favors and statue honors have independent realm ledgers', () => {
  const g = visit(), s = g.s
  for (let r=0;r<4;r++) {
    s.r = r
    s.hp = 10
    g.visit('fountain','Drink')
    assert.equal(s.hp,g.max)
    s.hp = 16
    g.visit('fountain','Drink')
    assert.equal(s.hp,16)
    const ore = s.bag.ore
    g.visit('well','2 then 1')
    assert.equal(s.bag.ore,ore)
    g.visit('well','1 then 2')
    assert.equal(s.bag.ore,ore+1)
    Object.assign(s.bag,{wood:3,ore:2,flower:3,shroom:4})
    g.visit('house','Give')
    assert.equal(g.visit('house').buttons.length,1)
    g.visit('statue','Show')
    assert.equal(s.mastery.sword,r*12)
    g.p.boss = true
    g.visit('statue','Show')
    g.visit('statue','Show')
    assert.equal(s.mastery.sword,(r+1)*12)
  }
  assert.equal(s.bag.coin,104)
})
