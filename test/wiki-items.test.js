import test from 'node:test'
import assert from 'node:assert/strict'
import { itemPages } from '../public/wiki-items.js'
import { items, recipes, weapons } from '../public/game.js'
import { currencyNames, rates, traders } from '../public/currency.js'
import { dishes, fishGuide, fishValue } from '../public/fishing.js'
import { worlds, relics } from '../public/lore.js'
import { materials } from '../public/gear.js'
import { mints, planetRecipes } from '../public/regions.js'
import { trophies } from '../public/bosses.js'

const currencies={...currencyNames,...Object.fromEntries(mints.map((name,i)=>['mint'+i,name]))}
test('wiki returns fresh, serializable pages with stable unique IDs and complete art metadata in Node', () => {
  const pages = itemPages()
  assert.equal(new Set(pages.map(p=>p.id)).size,pages.length)
  assert.deepEqual(JSON.parse(JSON.stringify(pages)),pages)
  const categories = ['Supplies','Treasures','Fishing','Crafting','Materials','Currency']
  for (const p of pages) {
    for (const k of ['id','name','description','source']) assert.ok(p[k]?.trim(),p.id+' · '+k)
    assert.ok(categories.includes(p.category),p.id)
    assert.ok(Object.keys(p.stats).length)
    for (const value of Object.values(p.stats)) assert.ok(typeof value==='string' || Number.isFinite(value))
    assert.ok(['icon','specimen'].includes(p.art[0]) && p.art[1])
  }
  pages[0].name='changed'
  pages[0].stats.Skill = 'changed'
  const first = itemPages()[0]
  assert.notEqual(first.name,'changed')
  assert.notEqual(first.stats.Skill,'changed')
})

test('inventory, recipes, named weapons, unique sigils and quest rewards are discoverable by name', () => {
  const pages = itemPages()
  const names = new Set(pages.map(p=>p.name))
  for (const name of [...Object.values(items), ...weapons, ...recipes.map(r=>r.title),
      ...worlds.map(w=>w.sigil),'Axe','Pickaxe','Pulse pistol','Arc staff','Handline','Spring rod',
      'The Captain’s Spur','The Black Purse','The Vesper Press']) assert.ok(names.has(name),name)
  assert.equal(pages.filter(p=>p.category==='Currency').length,Object.keys(currencies).length)
  for(const {mint,title} of planetRecipes.slice(4)){
    assert.equal(pages.find(p=>p.id==='currency-'+mint)?.stats.Relic,title)
  }
  for (const [id,mint] of Object.entries(traders)) {
    const p = pages.find(p=>p.name===currencyNames[id])
    assert.equal(p.stats.Buy,mint.ask+' crowns')
    assert.equal(p.stats['With seal'],rates({tradeSeals:[id]},id).sell+' crowns')
  }
})

test('specimen IDs match every collectible, forge material, fish, meal, trophy and currency', () => {
  const specs = itemPages().filter(p=>p.art[0]==='specimen')
  const expected = {
    fish:fishGuide.map(([name])=>name), meal:dishes.map(([name])=>name),
    material:materials.map(m=>m.name), relic:relics.map(m=>m.name), trophy:trophies.map(m=>m.name),
    currency:currencies,
  }
  for (const [type,list] of Object.entries(expected)) {
    const group = specs.filter(p=>p.art[1]===type)
    assert.equal(group.length,Object.keys(list).length)
    for (const [index,name] of Object.entries(list)) {
      const id = type==='currency'? index : Number(index)
      const p = group.find(page=>page.art[2]===id)
      assert.equal(p?.name,name)
      if (type==='fish') assert.equal(p.stats.Sell,fishValue[id%4]+' crowns')
      if (type==='meal') assert.equal(p.stats.Healing,dishes[id][1]+' HP')
    }
  }
})
