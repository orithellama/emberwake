import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecastLabel,forecastMinutes,forecastAge,weather,localBiome} from '../public/climate.js'
import {W,H} from '../public/world.js'
import {newGame} from '../public/game.js'
import {storm} from '../public/adventure.js'

test('crossing a map edge on either axis keeps the same forecast and storm risk',()=>{
  const s=newGame(8)
  for(let n=0;n<24;n++){
    s.minutes=900+n*forecastMinutes
    const sky=weather(s),risk=storm({s,zone:{}})
    if(!n)assert.equal(sky,'rain')
    for(const at of [{x:W/2-1},{i:1,x:1-W/2},{y:H/2-1},{j:1,y:1-H/2}]){
      const local={...s,...at}
      assert.equal(localBiome(local),'meadow')
      assert.equal(weather(local),sky)
      assert.equal(storm({s:local,zone:{}}),risk)
    }
  }
})

test('each planet holds its forecast for six game hours, including across reloads',()=>{
  assert.equal(forecastMinutes,360)
  for(let planet=0;planet<20;planet++){
    const s={...newGame(8),r:planet%4}
    if(planet>=4)s.frontier=planet-4
    for(let n=0;n<8;n++){
      const start=540+forecastMinutes*n
      s.minutes=start
      assert.equal(forecastAge(s),0)
      const expected=weather(s)
      for(const offset of [1,89,90,179,180,270,359.99]){
        s.minutes=start+offset
        assert.equal(weather(JSON.parse(JSON.stringify(s))),expected)
      }
    }
  }
})

test('the field forecast shows the next check and respects permanent climates',()=>{
  const s=newGame(8)
  assert.equal(weather(s),'clear')
  s.minutes=899.9
  assert.equal(forecastLabel(s),'Clear · Next forecast 15:00')
  s.minutes=900
  assert.equal(forecastLabel(s),'Rain · Next forecast 21:00')
  s.minutes=1260
  assert.equal(forecastLabel(s),'Rain · Next forecast 03:00')
  assert.equal(forecastLabel({...s,frontier:6}),'Rain · Local climate')
  assert.equal(forecastLabel({...s,frontier:1}),'Snow · Local climate')
  assert.equal(weather({...s,inside:'cave'}),'cave')
  const biomes=new Set()
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const local={...s,i,j},biome=localBiome(local)
    if(biome==='tundra'||biome==='desert'){
      biomes.add(biome)
      assert.equal(weather(local),biome==='tundra'?'snow':'wind')
    }
  }
  assert.equal(biomes.size,2)
})
