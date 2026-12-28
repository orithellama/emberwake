import test from 'node:test'
import assert from 'node:assert/strict'
import {access, readFile} from 'node:fs/promises'
import {wikiDocs} from '../scripts/wiki-docs.js'
import {byId} from '../public/catalogue.js'
import {growingZones, nativeCrops} from '../public/nursery.js'

const docs = wikiDocs()

test('the GitHub wiki is current, complete and navigable from a local checkout', async () => {
  for (const [file, expected] of Object.entries(docs)) {
    const url = new URL('../docs/wiki/'+file, import.meta.url)
    const text = await readFile(url, 'utf8')
    assert.ok(text === expected, file+' is stale. Run npm run docs:wiki')
    assert.doesNotMatch(text, /\b(undefined|null|NaN)\b/)
    if (file !== 'README.md') {
      assert.ok(docs['README.md'].includes(']('+file+')'),file)
      assert.ok(text.includes('](README.md)'),file)
    }
    for (const [,link] of text.matchAll(/\]\(([^)]+)\)/g)) await access(new URL(link, url))
  }
})

test('every planet has landing instructions, weather odds and its native crops', () => {
  const routes = Object.values(byId.get('guide-travel').refs).flat()
  assert.equal(routes.length, growingZones.length)
  for (const [,id] of routes) {
    const planet = byId.get(id)
    assert.ok(docs['Travel.md'].includes('| '+planet.name+' | '+planet.source+' |'), id)
  }
  for (const index of growingZones.keys()) {
    const weather = byId.get('weather-'+index)
    for (const value of Object.values(weather.stats)) assert.ok(docs['Weather.md'].includes(value), weather.name)
    const crops = nativeCrops(index<4 ? {r:index} : {frontier:index-4})
    for (const crop of crops.values()) assert.ok(docs['Harvesting.md'].includes('| '+crop.name+' |'), crop.name)
  }
})

test('the combat guide covers every Fighting book attack and its special', () => {
  for (const [label,id] of Object.values(byId.get('guide-techniques').refs).flat()) {
    const {Cost, Reach} = byId.get(id).stats
    assert.ok(docs['Combat.md'].includes('| '+label+' | '+Cost+' | '+Reach+' |'), id)
  }
})
