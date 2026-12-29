import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecastLabel,forecastMinutes,forecastAge,weather,localBiome,conditions,outlook,weatherLayers} from '../public/forecast.js'
import {W,H} from '../public/world.js'
import {Game,newGame} from '../public/game.js'
import {storm,tickAdventure} from '../public/adventure.js'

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

test('the field forecast reports strength and respects local climate limits',()=>{
  const s=newGame(8)
  assert.equal(weather(s),'clear')
  s.minutes=899.9
  assert.equal(forecastLabel(s),'Clear · Next forecast 15:00')
  s.minutes=900
  assert.equal(forecastLabel(s),'Drizzle · Next forecast 21:00')
  s.minutes=1260
  assert.equal(forecastLabel(s),'Rain · Next forecast 03:00')
  assert.deepEqual(outlook(s).map(entry=>entry.time),['Now','03:00','09:00'])
  assert.equal(weather({...s,inside:'cave'}),'cave')
  const biomes=new Set()
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const local={...s,i,j},biome=localBiome(local)
    if(biome==='tundra'||biome==='desert'){
      biomes.add(biome)
      assert.equal(conditions(local).effect,biome==='tundra'?'frost':'dust')
      assert.ok(!['ash','rain'].includes(weather(local)))
    }
  }
  assert.equal(biomes.size,2)
})

test('the local weather builds and subsides, with intermittent storms and matching outlooks',()=>{
  for(const [frontier,hazard] of [[1,'Blizzard'],[2,'Dust storm'],[3,'Cinder storm'],
    [6,'Thunderstorm'],[10,'Solar flare'],[15,'Ion storm'],[0,'Gale']]){
    const s={...newGame(413),frontier}
    let severe=0
    for(let k=0;k<180;k++){
      s.minutes=540+k*forecastMinutes
      const c=conditions(s)
      assert.equal(c.storm,'')
      if(!c.hazard)continue
      if(frontier!==0)assert.equal(c.hazard,hazard)
      if(c.hazard!==hazard)continue
      severe++
      assert.equal(outlook({...s,minutes:s.minutes-360})[1].hazard,hazard)
      s.minutes+=2*c.start
      assert.equal(conditions({...s,minutes:s.minutes-3}).approaching,hazard)
      s.minutes+=20
      const peak=conditions(s)
      assert.equal(peak.storm,hazard)
      assert.ok(peak.intensity>c.intensity)
      assert.deepEqual(peak,conditions(JSON.parse(JSON.stringify(s))))
      s.minutes+=2*c.duration
      assert.equal(conditions(s).storm,'')
      assert.equal(outlook(s)[0].hazard,'')
    }
    assert.ok(severe>0&&severe<60,frontier+' had '+severe+' severe watches')
  }
})

test('weather blends across time and space without rolling again at a streaming edge',()=>{
  const s={...newGame(8),minutes:963}
  const west=conditions({...s,x:W/2-.001}),east=conditions({...s,i:1,x:.001-W/2})
  assert.ok(Math.abs(west.intensity-east.intensity)<.00001)
  assert.equal(west.sky,east.sky)
  const one={...s,frontier:6},two={...one,i:4}
  assert.equal(weather(one),weather(two))
  assert.notEqual(conditions(one).intensity,conditions(two).intensity)
  for(const minutes of [889,895,899.99,900,900.01,905,911]){
    const layers=weatherLayers({...s,minutes})
    assert.equal(layers.length,2)
    assert.ok(layers.every(l=>l.opacity>0&&l.opacity<1))
    assert.ok(Math.abs(layers.reduce((n,l)=>n+l.opacity,0)-1)<1e-9)
  }
  const rainAt=minutes=>weatherLayers({...s,minutes}).find(c=>c.sky==='rain').opacity
  assert.ok(rainAt(899.99)<.5&&rainAt(900.01)>.5)
  assert.ok(rainAt(900.01)-rainAt(899.99)<.002)
})

test('fair days, mist and ordinary rain coexist with lightning, which only fires in electrical storms',()=>{
  const s=newGame(8),seen=new Set()
  for(let k=0;k<125;k++){
    s.minutes=540+k*forecastMinutes
    for(let sec=0;sec<180;sec++){
      const c=conditions(s)
      seen.add(c.name)
      if(c.lightning){
        assert.equal(c.storm,'Thunderstorm')
        assert.ok(c.lightning.age>=0&&c.lightning.age<3)
        seen.add('bolt')
      }
      s.minutes+=2
    }
  }
  for(const name of ['Clear','Mist','Drizzle','Rain','Downpour','Thunderstorm','bolt'])assert.ok(seen.has(name),name)
})

test('solar flare strikes are marked, use fire resistance and cancel under cover',()=>{
  const g=new Game(newGame(413)),s=g.s
  g.jump(-4,-4)
  s.frontier=10
  s.minutes=720
  assert.equal(conditions(s).storm,'Solar flare')
  assert.equal(storm(g),'','sheltered in town')
  Object.assign(g.zone,{objects:[],type:'wild'})
  assert.equal(storm(g),'Solar flare')
  const sounds=[],hits=[]
  g.sound=key=>sounds.push(key)
  g.takeHit=(n,source)=>hits.push(source)
  tickAdventure(g,.01)
  g.time=8;tickAdventure(g,.01)
  assert.equal(g.tempest.name,'Solar flare')
  assert.equal(sounds.at(-1),'stormWarning')
  g.time=10;tickAdventure(g,.01)
  assert.equal(hits[0].element,'fire')
  assert.equal(sounds.at(-1),'solarFlare')
  assert.ok(g.fx.some(f=>f.weatherImpact==='Solar flare'))
  g.time=24;tickAdventure(g,.01)
  assert.ok(g.tempest)
  g.zone.objects.push({kind:'fire',x:s.x,y:s.y})
  g.time+=2;tickAdventure(g,.01)
  assert.equal(g.tempest,null)
  assert.equal(hits.length,1)
})
