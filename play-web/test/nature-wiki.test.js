import test from 'node:test'
import assert from 'node:assert/strict'
import {byId} from '../public/catalogue.js'
import {harvestCatalogue} from '../public/harvests.js'
import {refinement} from '../public/refining.js'
import {harvestMinutes} from '../public/regrowth.js'
import {cropRecipe, growingZones, nativeCrops, waterCost} from '../public/nursery.js'
import {itemPages} from '../public/wiki-items.js'
import {recipes} from '../public/game.js'

const items = new Map(itemPages().filter(p=>['Supplies','Materials'].includes(p.category)).map(p=>[p.name,p]))

test('wild return times, dry watering costs and workshop links match each species', () => {
  for (const index of growingZones.keys()) {
    const world = index<4 ? {r:index} : {frontier:index-4}
    const water = waterCost({...world,inside:'cabin'})
    for (const crop of nativeCrops(world).values()) {
      const p = items.get(crop.name)
      const time=harvestMinutes(crop.node,crop.id)+' min'
      assert.equal(p.stats.Return,crop.node==='tree'?'Tree · '+time+' / Log · '+harvestMinutes('log',crop.id)+' min':time,crop.name)
      assert.ok(p.stats['Plant here'].includes(water+' flask'),crop.name)
      assert.ok(p.related.includes('workshop-'+cropRecipe(crop).output),crop.name)
      assert.ok(p.related.includes(index<4?'planet-'+index:'space-survey-'+(index-4)),crop.name)
      if (crop.node==='tree') assert.ok(p.stats.Harvest.startsWith('1 '+crop.name+' '),crop.name)
      else assert.match(p.stats.Harvest,/1–4.*6, 11 and 16/)
    }
  }
  assert.equal(byId.get('native-raw20tree').stats.Harvest,'1 Vesper lattice per log')
  assert.equal(byId.get('native-raw20tree').stats.Return,harvestMinutes('log','raw20tree')+' min')
  assert.equal(byId.get('native-raw20flower').stats.Return,undefined)
  assert.ok(!byId.get('field-nightlace').related.includes('recipe-potion'))
})

test('ore pages show the return time for each deposit, including guild and dive sites', () => {
  for (const h of harvestCatalogue.filter(m=>m.node==='ore')) {
    const p=items.get(h.name)??byId.get('workshop-'+h.id)
    assert.equal(p.stats.Return,harvestMinutes('ore',h.id)+' min',h.name)
    const seam=byId.get('node-seam-'+(h.index-4))
    if(seam)assert.equal(seam.stats.Refill,p.stats.Return,h.name)
  }
  const dive=byId.get('place-dive').stats.Seam
  assert.ok(dive.includes(harvestMinutes('ore','raw4ore')+' minutes of play in Coral Sea'))
  assert.ok(dive.includes(harvestMinutes('ore','raw18ore')+' in Night Reef'))
})

test('refinable stock links both ways between raw species and forge materials', () => {
  for (const h of harvestCatalogue) {
    const plan = refinement(h.id)
    if (!plan) continue
    const source = items.get(h.name)
    const output = byId.get(plan.metal.replace('metal:','material-'))
    assert.ok(source.related.includes(output.id),h.name)
    assert.ok(output.refs['Refine one of'].some(([,id])=>id===source.id),h.name)
    if (plan.cargo) assert.ok(source.related.includes('space-cargo-'+plan.cargo.id),h.name)
  }
})

test('brewing pages include both skills and a route to the bottled drink and hotbar', () => {
  for (const recipe of recipes.filter(r=>r.output)) {
    const p = byId.get('recipe-'+recipe.id)
    assert.match(p.stats.Experience,/15 Crafting XP · 15 Alchemy XP/)
    assert.ok(p.related.includes('item-'+recipe.output))
    assert.ok(p.related.includes('guide-hotbar'))
    assert.ok(byId.get('item-'+recipe.output).related.includes(p.id))
  }
  assert.match(byId.get('recipe-warp').stats.Experience,/15 Crafting XP · 15 Engineering XP/)
  assert.match(byId.get('recipe-fire').stats.Experience,/15 Firemaking XP/)
})
