import test from 'node:test'
import assert from 'node:assert/strict'
import { worldPages } from '../public/wiki-world.js'
import { generate, layout, monsters, resources } from '../public/world.js'
import { worlds } from '../public/lore.js'
import {campaign} from '../public/kingdoms.js'
import { shops, landmarks } from '../public/districts.js'
import { skills } from '../public/game.js'
import { shipNames } from '../public/flight.js'
import { stations } from '../public/orbit.js'
import { upgradePaths } from '../public/upgrades.js'
import { guildGrounds } from '../public/guild-grounds.js'

const pages=worldPages()
const index=new Map(pages.map(page=>[page.id,page]))

test('world pages have stable ids, illustrations and useful text without requiring the DOM',()=>{
  assert.deepEqual(worldPages(),pages)
  assert.equal(index.size,pages.length)
  assert.deepEqual(new Set(pages.map(p=>p.category)),new Set(['Creatures','People','Places','Skills','Ships','Quests','Gathering']))
  for(const p of pages){
    assert.match(p.id,/^[a-z0-9-]+$/)
    assert.ok(p.name && p.source && p.description.length>35,p.id)
    assert.ok(Object.keys(p.stats).length,p.id)
    assert.doesNotMatch(JSON.stringify(p),/undefined|\bNaN\b/)
    assert.ok(['icon','entity'].includes(p.art[0]) && p.art[1])
    assert.equal(p.art.length,p.art[0]==='entity'?4:2)
    assert.ok(p.art.slice(2).every(Number.isInteger))
  }
})

test('all monster health, guardian tactics and sentinel values match the playable realms',()=>{
  const found=new Set()
  worlds.forEach((world,r)=>{
    const site=layout(413,r,true).dungeon
    for(const inside of ['dungeon','deep5']){
      const z=generate(413,r,...site,inside,true)
      const boss=z.objects.find(o=>o.kind==='guardian')
      const page=index.get((inside==='dungeon'?'guardian-':'sentinel-')+r)
      assert.equal(page.stats.HP,boss.max)
      assert.equal(page.art[2],r)
      assert.ok(page.stats.Attack && page.stats.Warning && page.stats.Difficulty)
      if(boss.boss)assert.equal(page.name,world.boss)
    }
    const areas=[[0,0,''],[0,0,'cave'],[0,0,'dungeon']]
    // Bloomreach's native species live beyond the harbor and safe settlements.
    if(!r)for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)areas.push([i,j,''])
    for(const [i,j,inside] of areas){
      const zone=generate(413,r,i,j,inside,true)
      guildGrounds({changes:{},chops:{}},zone)
      for(const o of zone.objects){
        if(!monsters.includes(o.kind)||o.kind==='guardian')continue
        found.add(o.kind)
        const page=index.get('creature-'+o.kind)
        const bonus=inside?0:Math.min(5,Math.floor(Math.hypot(i,j)/4))*3
        assert.equal(Number(page.stats.HP.split(' / ')[r])+bonus,o.max)
      }
    }
  })
  assert.deepEqual(found,new Set(monsters.filter(id=>id!=='guardian')))
})

test('each facility, skill, resource, station, ship and upgrade is indexed',()=>{
  for(const k of [...shops,...landmarks])assert.ok(index.has('place-'+k))
  for(const k of resources)assert.ok(index.has('node-'+k))
  for(const k of Object.keys(skills))assert.equal(index.get('skill-'+k).name,skills[k])
  for(const [k] of stations)assert.ok(index.has('station-'+k))
  for(const ship of shipNames)assert.ok(index.has('ship-'+ship.toLowerCase()))
  for(const [key,path] of Object.entries(upgradePaths)){
    const page=index.get('upgrade-'+key)
    path.costs.forEach((bill,i)=>assert.ok(page.stats['Tier '+(i+1)].includes(bill.money.coin+' Crowns')))
  }
})

test('guardian routes lead through story chapters and village letters stay optional',()=>{
  assert.match(index.get('quest-letters').source,/Optional/)
  worlds.forEach((world,r)=>{
    const entry=index.get('quest-guardian-'+r)
    const i=campaign.findIndex(e=>e.guardian&&e.world===r)
    assert.equal(entry.stats.Chapter,i+1)
    assert.equal(entry.stats.Guardian,world.boss)
    assert.ok(entry.description.includes(campaign[i-1].name))
    assert.ok(entry.stats.Next.includes(campaign[i+1].name))
    assert.ok(entry.related.includes('kingdoms-chapter-'+(i+1)))
    assert.ok(!index.has('quest-seals-'+r))
  })
  assert.match(index.get('place-seal').description,/survey log/)
})

test('royal outcomes stay in the optional spoiler field',()=>{
  const post=index.get('quest-black-post')
  assert.match(post.spoiler,/broadcast/i)
  assert.doesNotMatch(post.description,/broadcast/i)
})
