import {test} from 'node:test'
import assert from 'node:assert/strict'
import {byId} from '../public/catalogue.js'
import {forecastOdds,forecastMinutes,stormChance,weather,localBiome} from '../public/forecast.js'
import {hash} from '../public/world.js'
import {regions} from '../public/regions.js'
import {placeName} from '../public/kingdoms.js'
import {surveys} from '../public/starfields.js'
import {worlds} from '../public/lore.js'

test('the weather index and the route for every planet lead to the same forecast',()=>{
  const guide=byId.get('guide-weather')
  assert.match(guide.stats.Storms,new RegExp(stormChance+'%'))
  assert.equal(guide.stats.Duration.startsWith(forecastMinutes/60+' game hours'),true)
  const links=Object.values(guide.refs).flat()
  assert.equal(links.length,worlds.length+surveys.length)
  for(const [i,[name,id]] of links.entries()){
    assert.equal(name,placeName(i))
    const home=i<worlds.length?'planet-'+i:'space-survey-'+(i-worlds.length)
    assert.ok(byId.get(home).related.includes(id))
    assert.ok(byId.get(id).related.includes(home))
    assert.equal(id,'weather-'+i)
  }
})

test('published chances cover outdoor terrain and predict the actual sky on each world',()=>{
  for(let index=0;index<worlds.length+surveys.length;index++){
    const survey=index>=worlds.length
    const stats=byId.get('weather-'+index).stats
    const areas=new Set()
    for(let watch=2;watch<=325;watch++){
      const s={seed:413,continent:true,minutes:watch*forecastMinutes-180,i:watch%18-9,j:Math.floor((watch-2)/18)-9,
        r:survey?0:index,frontier:survey?index-worlds.length:undefined}
      const biome=localBiome(s)
      const area=survey?'Whole planet':index===0?regions[biome].name:regions[biome].climate
      const {chances,storms}=forecastOdds(index,biome)
      if(!areas.has(area)){
        areas.add(area)
        assert.equal(Object.values(chances).reduce((a,b)=>a+b),100)
        assert.ok(stats[area],placeName(index)+' · '+area)
        for(const [sky,percent] of Object.entries(chances))assert.ok(stats[area].includes(percent+'% '+sky))
        for(const [sky,storm] of Object.entries(storms))assert.ok((stats['Possible storms']||stats[area]).includes(sky+' → '+storm))
      }
      let roll=hash(s.seed,watch,index,811)%100
      const [prediction]=Object.entries(chances).find(([,percent])=>(roll-=percent)<0)
      assert.equal(prediction,weather(s),placeName(index)+' · '+area)
    }
  }
})
