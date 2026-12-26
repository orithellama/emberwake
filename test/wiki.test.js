import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogue, categories, byId, pageSize, planetPages, searchCatalogue, slots } from '../public/catalogue.js'
import { gearCount, gearInfo, materials } from '../public/gear.js'
import { worlds } from '../public/lore.js'
import { gravityAt, walkingSpeed, dodgeTime } from '../public/orbit.js'
import { flightPages } from '../public/dogfight.js'
import { nightRules } from '../public/night.js'

test('the offline index has distinct links, supported art and no missing cross-references', () => {
  assert.equal(byId.size,catalogue.length)
  assert.deepEqual(new Set(categories),new Set(catalogue.map(p=>p.category)))
  for (const p of catalogue) {
    assert.match(p.id,/^[a-zA-Z0-9-]+$/)
    assert.equal(byId.get(p.id),p)
    assert.ok(['entity','planet','gear','specimen','icon'].includes(p.art[0]),p.id)
    assert.ok(p.name && p.description && p.source && Object.keys(p.stats).length,p.id)
    for (const id of p.related||[]) assert.ok(byId.has(id),p.id+' links to '+id)
  }
  for (const p of flightPages()) assert.deepEqual(byId.get(p.id),p)
})

test('all planets and the moon report the same movement values as the game', () => {
  const pages = planetPages()
  assert.equal(pages.length,worlds.length+1)
  for(const [i,p] of pages.entries()) {
    const g = gravityAt(i<worlds.length?{r:i}:{r:0,inside:'moon'})
    assert.equal(p.stats.Gravity,g+' g')
    assert.equal(p.stats['Dodge time'],dodgeTime(g).toFixed(2)+' s')
    assert.equal(p.stats['Walking speed'],Math.round(walkingSpeed(g))+' px/s')
  }
  assert.equal(pages.at(-1).name,'Vesper')
})

test('the three survey worlds have distinct gravity, speed and colony exports',()=>{
  const surveys=catalogue.filter(v=>v.category==='Planets'&&v.id.startsWith('space-survey-'))
  assert.equal(surveys.length,3)
  assert.equal(new Set(surveys.map(p=>p.stats.Export)).size,3)
  for(const p of surveys){
    assert.equal(p.stats['Walking speed'],Math.round(82/Math.sqrt(parseFloat(p.stats.Gravity)))+' px/s')
  }
})

test('pagination spans every gear record exactly once and clamps invalid pages', () => {
  const query = {category:'Gear'}
  const {pages,count} = searchCatalogue(query)
  assert.equal(count,gearCount)
  assert.equal(pages,Math.ceil(gearCount/pageSize))
  const ids = new Set()
  for(let page=1;page<=pages;page++) {
    for(const entry of searchCatalogue({...query,page}).entries) {
      const id = entry.art[1]
      assert.equal(entry.name,gearInfo(id).name)
      assert.equal(ids.has(id),false)
      ids.add(id)
    }
  }
  assert.equal(ids.size,gearCount)
  assert.equal(searchCatalogue({...query,page:999999}).page,pages)
  for(const page of ['oops',-5,0,Infinity,1.3]) assert.equal(searchCatalogue({...query,page}).page,1)
  assert.equal(searchCatalogue({q:'nothing matches this entire phrase'}).count,0)
})

test('gear facets intersect for all seven slots, including Pickaxe', () => {
  for (const slot of slots) {
    const category='Gear'
    assert.equal(searchCatalogue({category,slot}).count,480)
    for (const {name:material} of materials) {
      const match = searchCatalogue({category,slot,rarity:'Legendary',material})
      assert.equal(match.count,8)
      for (const p of match.entries) {
        assert.equal(p.stats.Slot,slot)
        assert.equal(p.stats.Material,material)
        assert.equal(p.stats.Rarity,'Legendary')
      }
    }
  }
})

test('name matches lead, other words match stats and sources, and saved results stay scoped', () => {
  const first=q=>searchCatalogue({q}).entries[0]?.id
  assert.equal(first(' DARK matter '),'currency-darkMatter')
  assert.equal(first('  The Captain\u0027s Spur '),'post-spur')
  assert.equal(first('the-briar stag'),'guardian-0')
  assert.equal(searchCatalogue({q:'0.22 g',category:'Planets'}).entries[0]?.name,'Vesper')
  const saved=new Set(['guide-mobile','planet-0','obsolete'])
  assert.equal(searchCatalogue({saved,category:'Saved'}).count,2)
  assert.equal(searchCatalogue({saved,category:'Saved',q:'transfer'}).entries[0]?.id,'guide-mobile')
  assert.equal(searchCatalogue({saved,category:'Saved',q:'Hellfire'}).count,0)
})

test('guides include progression, light, healing, housing, co-op and the one-time transfer', () => {
  for (const key of ['night','shelter','combat','maps','potions','powers','gear','housing','respawn','coop','saves','mobile']) {
    assert.equal(byId.get('guide-'+key).category,'Guides')
  }
  const fire=byId.get('guide-shelter')
  assert.equal(fire.stats.Protection,nightRules.shelter+' px')
  assert.equal(fire.stats.Limit,nightRules.limit+' at once')
  const mobile=byId.get('guide-mobile')
  assert.match(mobile.description,/trusted Wi-Fi/)
  assert.match(mobile.source,/QR code/)
  assert.equal(mobile.stats['Claim window'],'5 minutes')
})
