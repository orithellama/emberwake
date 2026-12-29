import test from 'node:test'
import assert from 'node:assert/strict'
import {byId,searchCatalogue} from '../public/catalogue.js'
import {campaign,firstVisit,placeName} from '../public/kingdoms.js'
import {worlds} from '../public/lore.js'
import {Expedition,outerSystem,price} from '../public/space.js'
import {access,biomes,kit,landingAid,readings} from '../public/frontier.js'
import {localIngredient,raw} from '../public/harvests.js'
import {Game,newGame} from '../public/game.js'

test('the route index lists each world when it first opens, including the extra gas mask check',()=>{
  const rows=Object.values(byId.get('guide-travel').refs).flat()
  const order=[...new Set(campaign.map(e=>e.world))]
  assert.equal(rows.length,order.length)
  const {s}=new Game(newGame(413))
  s.gear.warp=1
  for(const p of s.progress)p.boss=true
  for(const [j,world] of order.entries()){
    const [label,id]=rows[j],step=firstVisit(world),survey=world>=worlds.length
    const index=survey?world-worlds.length:world,body={kind:survey?'planet':'realm',index}
    assert.ok(label.includes(placeName(world)))
    assert.equal(byId.get(id).name,placeName(world))
    if(!step)continue
    assert.ok(label.includes('Finish chapter '+step))
    s.space={kit:{}}
    s.journey={step:step-1}
    assert.equal(access(s,body).open,false)
    s.journey.step=step
    const mask=label.includes('Gas mask')
    assert.equal(access(s,body).open,!mask)
    if(mask){
      assert.equal(access(s,body).gear,'mask')
      s.space.kit.mask=true
      assert.equal(access(s,body).open,true)
    }
  }
})

test('survey reference pages use the actual sector, scans, service pact, natives and weather',()=>{
  const bodies=outerSystem(17412)
  for(const {index:i,sector} of bodies.filter(o=>o.kind==='planet')){
    const p=byId.get('space-survey-'+i),aid=landingAid(i)
    assert.equal(p.stats.Sector,bodies.find(o=>o.kind==='port'&&o.index===sector).name)
    assert.equal(p.stats['Survey report'].includes('File at'),!!sector)
    assert.deepEqual([p.stats['Scan at 0, 0'],p.stats['Cave entrance'],p.stats[biomes[i].town]],readings(i))
    assert.ok(p.stats['Service pact'].includes('+'+aid.fuel+'% fuel · +'+aid.engine+'% engine'))
    assert.ok(p.related.includes('weather-'+(worlds.length+i)))
    for(const [name,id] of p.refs['Local harvests']){
      assert.equal(byId.get(id).name,name)
      assert.equal(raw[id.slice('native-'.length)].index,worlds.length+i)
    }
    for(const [name,id] of p.refs.Bosses)assert.ok(name.includes(byId.get(id).name))
  }
  const results=searchCatalogue({q:'Relay Zero Circuit ferrite',category:'Planets'})
  assert.deepEqual(results.entries.map(p=>p.name),['Neon Meridian'])
})

test('kit prices, diving ores and colony construction match ship offers',()=>{
  const gear=byId.get('space-kit')
  for(const item of kit)assert.equal(gear.stats[item.name],price(item.cost)||'Standard issue')
  const ocean=byId.get('guide-ocean')
  for(const [i,b] of biomes.entries()){
    if(b.theme!=='Ocean')continue
    const ore=localIngredient({frontier:i},'ore')
    assert.ok(ocean.refs['Seam ore'].some(([label,id])=>id==='space-survey-'+i&&label.includes(raw[ore].name)))
  }
  const s=newGame(413)
  s.frontier=0
  const run=new Expedition({s,goals:{city:[1,0],cave:[2,0]},canRest:()=>true})
  run.survey.survey=7
  for(let n=0;n<3;n++){
    run.survey.level=n
    const offer=run.offers().find(o=>o.id==='settle'+n)
    assert.equal(byId.get('space-settle').stats[offer.label].toLowerCase(),price(offer.cost).toLowerCase())
  }
})
