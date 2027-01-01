import {skillThreshold} from '../public/progression.js'
function trainNightWeapons(s){
  const xp=skillThreshold(65)
  s.mastery={sword:xp,gun:xp,staff:xp}
  s.professions={...s.professions,marksmanship:xp}
}
import {dropStack, stacks} from '../public/pack.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import {guard} from '../public/adventure.js'
import {selected,tempo,specialMove,equipArt} from '../public/disciplines.js'
import { canSalvage, conflict, dropGear, equip, equippedWeapon, forge, gearCount, gearInfo,
  initGear, maxMana, nightWeapons, canEquip, salvage, salvageYield, slots, stats } from '../public/gear.js'

const designs = Array.from({ length: gearCount }, (_, id) => gearInfo(id))
function setup(seed = 317) {
  const game = new Game(newGame(seed))
  initGear(game.s)
  return game
}

test('all fifteen forge types have designs in every material, tier and realm', () => {
  const names = new Set(designs.map(o => o.name))
  const effects = new Set(designs.map(o => JSON.stringify(Object.entries(o.bonus).sort())))
  assert.equal(names.size, gearCount)
  assert.equal(slots.length, 15)
  assert.ok(effects.size > 1000)
  for (const {id} of slots) {
    const items = designs.filter(o => o.slot === id && !o.nightfire && !o.mythic && !o.heirloom && !o.guild && o.uniform == null)
    assert.equal(items.length, 480)
    assert.equal(new Set(items.map(o => o.material)).size, 12)
    assert.equal(new Set(items.map(o => o.rarity)).size, 5)
    assert.equal(new Set(items.map(o => o.realm)).size, 4)
  }
})

test('every original design and all four night weapons retain their saved IDs', () => {
  const old = ['sword','gun','staff','armor','charm','pick','axe']
  for (const item of designs.slice(0,3360)) {
    const code = ((item.material * 7 + old.indexOf(item.slot)) * 5 + item.tier) * 8 + item.rune
    assert.equal(item.id, code)
  }
  assert.deepEqual(designs.slice(3360,3364).map(o => o.slot), ['staff','gun','sword','bow'])
  assert.deepEqual(designs.slice(3360,3364), nightWeapons)
  assert.deepEqual(gearInfo(1157).bonus, {attack:11,gun:2,magic:3})
  assert.equal(gearInfo(3359).name, 'Nightglass Labrys of Roots')
  const body=['helmet','legs','boots','ring','band','shield']
  for(const item of designs.slice(3364,6244)){
    const code=3364+((item.material*6+body.indexOf(item.slot))*5+item.tier)*8+item.rune
    assert.equal(item.id,code)
  }
})

test('the final carried copy moves out of the pack and returns on removal',()=>{
  const g=setup(),s=g.s
  const base=stacks(s).length
  s.armory.owned=[{id:0,count:1},{id:1,count:2}]
  assert.equal(stacks(s).length,base+2)
  assert.ok(equip(g,0))
  assert.equal(stacks(s).length,base+1)
  assert.ok(!stacks(s).some(o=>o.id==='gear:0'))
  assert.ok(equip(g,1))
  assert.deepEqual(stacks(s).filter(o=>o.id.startsWith('gear:')),[
    {id:'gear:0',count:1},{id:'gear:1',count:1}])
  const loaded=new Game(structuredClone(s))
  assert.deepEqual(stacks(loaded.s),stacks(s))
  assert.ok(equip(loaded,1))
  assert.equal(stacks(loaded.s).find(o=>o.id==='gear:1').count,2)
})

test('a full bag permits a direct gear swap but cannot lose or drop the outgoing item',()=>{
  const g=setup(),s=g.s
  s.armory.owned=Array.from({length:29-stacks(s).length},(_,id)=>({id,count:id===2?2:1}))
  assert.ok(equip(g,0))
  assert.equal(stacks(s).length,28)
  const before=structuredClone(s)
  for(const id of [0,2]){
    assert.equal(canEquip(s,id),false)
    assert.equal(equip(g,id),false)
    assert.deepEqual(s,before)
  }
  assert.ok(equip(g,1))
  assert.equal(stacks(s).length,28)
  assert.equal(s.armory.equipped.sword,1)
  assert.deepEqual(s.pack.floor,{})
  assert.ok(dropStack(g,'gear:0'))
  assert.ok(equip(g,1))
  assert.equal(stacks(s).length,28)
})

test('wands and staves share bindings, differ in cadence and power, and leave a shield in place',()=>{
  const g=setup(),s=g.s
  s.armory.stock[0]=3
  const [staff,wand,shield]=['staff','wand','shield'].map(slot=>designs.find(a=>a.slot===slot))
  for(const item of [staff,wand,shield])assert.ok(forge(g,item.id))
  s.fighting.spell='air'
  assert.ok(equip(g,staff.id))
  assert.ok(equip(g,shield.id))
  const spell=selected(s),delay=tempo(s,spell).delay,damage=g.damageFor('staff',spell)
  const before=stats(s)
  assert.ok(equip(g,wand.id))
  assert.equal(selected(s),spell)
  assert.equal(s.fighting.spell,'air')
  assert.deepEqual(stats(s),before)
  assert.equal(g.damageFor('staff',spell),Math.round(damage*.85))
  assert.equal(tempo(s,spell).delay,delay*.8)
  assert.deepEqual(s.armory.equipped,{wand:wand.id,shield:shield.id})
  s.adventure.stamina=10
  assert.ok(guard(g))
  assert.equal(s.adventure.stamina,0)
  const loaded=new Game(structuredClone(s))
  assert.deepEqual(loaded.s.armory.equipped,s.armory.equipped)
  assert.ok(equip(loaded,shield.id))
  loaded.s.adventure.stamina=10
  assert.equal(guard(loaded),false)
})

test('a physical crossbow provides heavy bolts and Pinning shot before permanent Archery unlock',()=>{
  const g=setup(),s=g.s
  s.armory.stock[0]=1
  const item=designs.find(a=>a.slot==='crossbow')
  assert.ok(forge(g,item.id))
  assert.ok(equip(g,item.id))
  assert.equal(s.slot,6)
  assert.equal(selected(s).id,'crossbow')
  assert.equal(specialMove(s).art.special,'Pinning shot')
  assert.equal(stats(s).bow,item.bonus.bow)
  const loaded=new Game(structuredClone(s))
  assert.equal(selected(loaded.s).id,'crossbow')
  assert.equal(equipArt(s,'bow','bow'),false)
  assert.ok(equip(loaded,item.id))
  assert.equal(loaded.s.slot,0)
  assert.ok(!loaded.s.gear.bow)
  s.gear.bow=1
  assert.ok(equipArt(s,'bow','bow'))
  assert.equal(stats(s).bow,item.bonus.bow)
  assert.ok(equipArt(s,'bow','crossbow'))
  assert.ok(equip(g,item.id))
  assert.equal(selected(s).id,'bow')
  assert.equal(equipArt(s,'bow','crossbow'),false)
})

test('body pieces forge, protect their own slots, and survive a save alongside tools and permanent upgrades', () => {
  const g = setup(), s = g.s
  s.bag.coin = 200
  s.armory.stock[0] = 10
  s.gear.boots = s.gear.shield = 1
  for (const slot of ['helmet','legs','boots','ring','band','shield','armor','charm','pick','axe']) {
    const item = designs.find(o => o.slot === slot && o.level === 1)
    assert.ok(forge(g,item.id))
    assert.ok(equip(g,item.id))
    assert.equal(conflict(s,item),item.id)
    assert.equal(canSalvage(s,item.id),false)
  }
  assert.equal(s.armory.stock[0],0)
  assert.equal(Object.keys(s.armory.equipped).length,10)
  const loaded = new Game(structuredClone(s)).s
  assert.deepEqual(loaded.armory,s.armory)
  assert.ok(stats(loaded).defense>0)
  assert.ok(stats(loaded).wood>0 && stats(loaded).ore>0)
  for (const slot of ['boots','shield']) {
    assert.ok(equip(g,s.armory.equipped[slot]))
    assert.equal(s.gear[slot],1)
  }
})

test('Q draws each weapon with only its own bonuses and never restores spent mana', () => {
  const g = setup(), s = g.s, a = s.armory
  s.level = 10
  trainNightWeapons(s)
  s.arts = {sword:'saber',staff:'ice',gun:'rifle',bow:'longbow'}
  s.fighting = {spell:'air',special:'gun',skill:'jump'}
  const kit = structuredClone([s.arts,s.fighting])
  const shield = designs.find(o => o.slot === 'shield')
  a.owned = [shield,...nightWeapons].map(o => ({id:o.id,count:1}))
  assert.ok(equip(g,shield.id))
  const base = stats(s),damage={}
  for (const weapon of nightWeapons) {
    damage[weapon.slot]=g.damageFor(weapon.slot,selected(s,weapon.slot))
    assert.equal(conflict(s,weapon),undefined)
    assert.ok(equip(g,weapon.id))
    assert.equal(equippedWeapon(s),weapon)
    assert.equal(s.slot === 6 ? 'bow' : s.style,weapon.slot)
    assert.equal(canSalvage(s,weapon.id),false)
  }
  const worn=structuredClone(a.equipped),mana=maxMana(s)
  s.adventure.mana=mana
  assert.equal(stacks(s).some(o=>o.id.startsWith('gear:')),false)
  assert.equal(Object.keys(worn).length,5)
  for (const slot of ['sword','gun','staff','bow','sword']) {
    assert.ok(g.changeStyle())
    const weapon=nightWeapons.find(w=>w.slot===slot)
    assert.equal(equippedWeapon(s),weapon)
    assert.deepEqual(a.equipped,worn)
    assert.deepEqual([s.arts,s.fighting],kit)
    assert.equal(maxMana(s),mana+2*(weapon.bonus.magic||0))
    assert.equal(s.adventure.mana,mana)
    const [key,n]=Object.entries(weapon.bonus)[0]
    assert.deepEqual(stats(s),{...base,[key]:base[key]+n})
    assert.ok(g.damageFor(slot,selected(s))>damage[slot])
  }
  assert.ok(equip(g,worn.sword))
  assert.equal(equippedWeapon(s),undefined)
  assert.deepEqual(stats(s),base)
  assert.equal(stacks(s).find(o=>o.id==='gear:'+worn.sword).count,1)
  assert.ok(g.changeStyle())
  assert.equal(equippedWeapon(s).id,worn.gun)
})

test('a locked bow is skipped, then a crossbow unlocks the fourth Q slot and shares it with a bow',()=>{
  const g=setup(),s=g.s
  s.level=10
  const [wand,gun,crossbow]=['wand','gun','crossbow'].map(slot=>designs.find(o=>o.slot===slot))
  const bow=nightWeapons.find(o=>o.slot==='bow')
  s.armory.owned=[wand,gun,crossbow,bow].map(({id})=>({id,count:1}))
  assert.equal(g.selectStyle('bow'),false)
  assert.equal(g.selectStyle('nonsense'),false)
  assert.ok(equip(g,gun.id))
  assert.ok(equip(g,wand.id))
  const cap=maxMana(s)
  assert.equal(cap,127+2*wand.bonus.magic)
  assert.ok(g.changeStyle())
  assert.equal(s.style,'sword')
  assert.ok(equip(g,crossbow.id))
  assert.equal(equippedWeapon(s).id,crossbow.id)
  assert.ok(g.selectStyle('staff'))
  assert.equal(equippedWeapon(s).id,wand.id)
  assert.ok(g.changeStyle())
  assert.equal(equippedWeapon(s).id,crossbow.id)
  assert.equal(selected(s).id,'crossbow')
  s.mastery.gun=skillThreshold(65)
  assert.ok(equip(g,bow.id))
  assert.deepEqual(s.armory.equipped,{wand:wand.id,gun:gun.id,bow:bow.id})
  assert.equal(stacks(s).find(o=>o.id==='gear:'+crossbow.id).count,1)
  assert.equal(selected(s).id,'crossbow') // Archery 65 keeps the unlocked technique
})

test('old saves with several weapons keep the active one in hand and retain every copy', () => {
  for (const {slot:active} of nightWeapons) {
    const s = newGame(413)
    s.level = 8
    trainNightWeapons(s)
    s.style = active === 'bow' ? 'sword' : active
    s.slot = active === 'bow' ? 6 : 0
    const owned = nightWeapons.map(o => ({id:o.id,count:2}))
    const equipped = Object.fromEntries(nightWeapons.map(o => [o.slot,o.id]))
    s.armory = {owned,equipped}
    const g = new Game(s)
    assert.deepEqual(g.s.armory.owned,owned)
    assert.deepEqual(g.s.armory.equipped,equipped)
    assert.equal(equippedWeapon(g.s).slot,active)
  }
})

test('weapon engravings cannot boost another style or a gathering swing', () => {
  const g = setup(), s = g.s
  const ordinary = {gun:g.damage('gun'),staff:g.damage('staff'),tool:g.damage('sword',false,true)}
  // Plumwood grants magic and the Sparks engraving grants gun damage.
  s.armory.owned.push({id:1,count:1})
  assert.ok(equip(g,1))
  assert.ok(stats(s).gun > 0 && stats(s).magic > 0)
  assert.equal(g.damage('sword',false,true),ordinary.tool)
  g.changeStyle()
  assert.equal(stats(s).gun,0)
  assert.equal(g.damage('gun'),ordinary.gun)
  g.changeStyle()
  assert.equal(g.damage('staff'),ordinary.staff)
})

test('seeded chest loot reaches every forge type and excludes the crawler lottery', () => {
  const {s} = setup(), seen = new Set()
  for (let i=0;i<200;i++) {
    dropGear(s,'chest')
    const item = gearInfo(s.armory.owned[0].id)
    assert.ok(!item.nightfire && item.realm===s.r)
    seen.add(item.slot)
  }
  assert.deepEqual(seen,new Set(slots.map(o => o.id)))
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
  s.bag.coin = 1000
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
  Object.assign(s.drops,{resin:5,pearl:3,starheart:3})
  assert.equal(forge(game,item.id),false)
  s.level=17
  assert.equal(forge(game,item.id),false)
  s.skill.craft=768
  assert.equal(forge(game,item.id),false)
  s.professions.smithing=432
  assert.equal(forge(game, item.id), true)
  assert.equal(s.drops.pearl+s.drops.starheart+s.drops.resin,0)
  assert.ok(a.stock[item.material] < 50)
  assert.ok(s.bag.coin < before.bag.coin)
  assert.ok(s.bag.crystal < before.bag.crystal)
  assert.ok(s.skill.craft > before.skill.craft)
  assert.equal(stats(s).gun, 0)
  s.level=item.level-1
  assert.equal(equip(game, item.id), false)
  s.level++
  assert.equal(equip(game,item.id),false)
  s.professions.marksmanship=skillThreshold(69)
  assert.ok(equip(game, item.id))
  assert.ok(stats(s).gun > 0)
})

test('switching gear replaces the old bonus, dropping a duplicate leaves the equipped piece intact', () => {
  const g = setup()
  const a = g.s.armory
  const [first, second] = designs.filter(o => o.level === 1 && o.slot === 'sword')
  a.stock[first.material] = 3
  for (const item of [first, first, second]) assert.ok(forge(g, item.id))
  assert.ok(equip(g, first.id))
  assert.ok(dropStack(g, 'gear:' + first.id))
  assert.equal(dropStack(g, 'gear:' + first.id), false)
  assert.equal(stats(g.s).attack, first.bonus.attack)
  assert.ok(equip(g, second.id))
  assert.equal(stats(g.s).attack, second.bonus.attack)
  assert.ok(dropStack(g, 'gear:' + first.id))
  assert.equal(a.stock[first.material], 0)
  assert.deepEqual(g.zone.objects.filter(o=>o.kind==='pickup').map(o=>o.count),[2])
  assert.ok(equip(g, second.id))
  assert.equal(stats(g.s).attack, 0)
})

test('salvage recovers the design’s own material at each tier and never pays twice', () => {
  const g = setup(), a = g.s.armory
  for (const [tier, amount] of [1, 1, 2, 4, 8].entries()) {
    const item = designs.find(o => o.tier === tier && o.material === 5 + tier)
    a.owned.push({id:item.id, count:1})
    assert.equal(salvageYield(item), amount)
    assert.ok(salvage(g, item.id))
    assert.equal(salvage(g, item.id), false)
    assert.equal(a.stock[item.material], amount)
    assert.equal(a.owned.length, 0)
  }
  assert.equal(a.stock.reduce((sum, n) => sum + n, 0), 16)
})

test('in a full pack salvage can reuse a vacated slot or stack, but never consumes worn gear', () => {
  const g = setup(), s = g.s, a = s.armory
  a.owned = Array.from({length:28 - stacks(s).length}, (_, id) => ({id, count:id ? 1 : 3}))
  assert.ok(equip(g, 0))
  const before = structuredClone(s)
  assert.equal(canSalvage(s, 0), false)
  assert.equal(salvage(g, 0), false)
  assert.deepEqual(s, before)
  assert.ok(salvage(g, 1))
  assert.equal(stacks(s).length, 28)
  assert.ok(salvage(g, 0))
  assert.ok(salvage(g, 0))
  assert.equal(salvage(g, 0), false)
  assert.equal(a.owned[0].count, 1)
  assert.equal(a.equipped.sword, 0)
  assert.equal(a.stock[0], 3)
  assert.deepEqual(s.pack.floor, {})
})

test('salvage reserves room for the full yield before consuming a legendary', () => {
  const g = setup(), a = g.s.armory
  const item = designs.find(o => o.tier === 4)
  a.owned.push({id:item.id, count:1})
  a.stock[item.material] = 1e9 - 7
  assert.equal(salvage(g, item.id), false)
  assert.equal(a.owned.length, 1)
  a.stock[item.material]--
  assert.ok(salvage(g, item.id))
  assert.equal(a.stock[item.material], 1e9)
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
