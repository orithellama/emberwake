import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {areaAt,areaName,borderSeats,layout,region,legacyRegion} from '../public/world.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,biomes} from '../public/frontier.js'
import {cityOrder} from '../public/cultures.js'
import {location} from '../public/waypoints.js'
import {foundingIssue} from '../public/settlement-space.js'

test('continuous country, sparse waystones and four named border seats per home planet',()=>{
  for(let r=0;r<4;r++){
    const towns=borderSeats(413,r)
    assert.equal(towns.length,4)
    assert.equal(new Set(towns.map(p=>p.biome)).size,4)
    if(!r)assert.deepEqual(towns.map(p=>[p.name,p.biome]),[
      ['Qasra','desert'],['Rimeholt','tundra'],['Aldermere','forest'],['Tamara','rainforest']])
    let stones=0,formerly=0,markets=0,posts=0,wild=0,neighbors=0
    for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
      const z=region(413,r,i,j)
      if(z.type==='waystone'){stones++;assert.ok(i*i+j*j>=100)}
      if(legacyRegion(413,r,i,j).type==='waystone')formerly++
      if(['borough','hamlet'].includes(z.type))markets++
      if(z.type==='outpost')posts++
      if(i*i+j*j<225||z.type!==z.biome)continue
      wild++
      const next=region(413,r,i+1,j)
      if(next.type===z.type){neighbors++;assert.equal(areaName(z),areaName(next))}
    }
    assert.ok(stones>0&&stones<formerly/8)
    assert.equal(markets,4)
    assert.ok(posts<25)
    assert.ok(wild>1700&&neighbors>wild*.72)
  }
})

function checkTown(g){
  const {s}=g,r=s.r
  const cities=s.realms[r].sites
  assert.equal(cities.length,7)
  assert.equal(new Set(cities.map(p=>p.name)).size,7)
  for(const [index,p] of cities.entries()){
    g.jump(p.i,p.j,0,45)
    const z=g.zone,guard=z.objects.find(o=>o.sentry),order=cityOrder(z)
    assert.equal(location(s,{r,i:p.i,j:p.j}).name,p.name)
    assert.equal(areaName(z),p.name)
    assert.ok(foundingIssue(s,0,0))
    assert.equal(z.objects.some(o=>o.waystone),index<3)
    assert.ok(guard&&order.army&&order.faith,p.name)
    let say
    g.dialog=(title,body,buttons)=>{say={title,body,buttons}}
    s.x=guard.x;s.y=guard.y
    g.use(guard)
    assert.ok(say?.body.includes(order.army),p.name)
    assert.ok(say.buttons.some(([text])=>text===order.faith))
  }
  const [x,y]=g.goals.city
  for(const [dx,type,building] of [[-1,'garrison','tower'],[1,'abbey','chapel']]){
    g.jump(x+dx,y-1,0,45)
    assert.equal(g.zone.type,type)
    assert.ok(g.zone.objects.some(o=>o.kind===building))
    assert.ok(g.zone.objects.some(o=>o.sentry))
  }
}

test('every capital has a garrison and abbey, and guards at all seven inhabited sites explain their allegiance',()=>{
  for(let r=0;r<4;r++)checkTown(new Game({...newGame(413),r}))
  for(let i=0;i<biomes.length;i++){
    const g=new Game({...newGame(413),journey:{step:campaign.length}})
    g.s.gear.warp=1;g.s.progress[0].boss=true;g.s.inOrbit=true
    const expedition=new Expedition(g)
    expedition.p.kit.mask=true
    assert.ok(enterPlanet(g.s,expedition.bodies.find(p=>p.id==='planet'+i)))
    checkTown(new Game(g.s))
  }
})

test('old settlement registers keep stores, residents and damage by slot, with the campaign towns in place',()=>{
  const s=new Game(newGame(413)).s
  const old=s.realms[0].sites[4]
  Object.assign(old,{i:111,j:-123,name:'Previous town',pop:119,health:68})
  old.stock.ore=31
  const g=new Game(JSON.parse(JSON.stringify(s)))
  const [capital,village,,,border]=g.s.realms[0].sites
  assert.deepEqual([capital.i,capital.j],layout(413,0,true).city)
  assert.deepEqual([village.i,village.j],layout(413,0,true).village)
  assert.equal(areaAt(413,0,border.i,border.j,true),'borough')
  assert.deepEqual([border.name,border.pop,border.health,border.stock.ore],['Rimeholt',119,68,31])
})
