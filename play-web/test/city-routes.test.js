import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildAuthority} from '../scripts/build-authority.js'
import {campaignHost} from '../online/campaign.js'
import {Game,newGame} from '../public/game.js'
import {areaName,charterTowns,legacyRegion,region} from '../public/world.js'
import {roadLandmark} from '../public/caravan.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {foundingIssue} from '../public/settlement-space.js'
import {cityInfo,cityLead,councilAction} from '../public/city-hall.js'
import {routeCities,departures,takePassage} from '../public/passage.js'
import {atlasCommand,validAtlasCommand,applyAtlasCommand} from '../public/atlas-input.js'
import {skillThreshold} from '../public/progression.js'
import {amount} from '../public/professions.js'

const play=()=>new Game(newGame(413))
const wire=x=>JSON.parse(JSON.stringify(x))

test('charter cities fill historic lots, preserve home terrain and extend the chart far beyond the first kingdom',()=>{
  const g=play()
  for(const seed of [413,420])for(let r=0;r<4;r++){
    const posts=charterTowns({...g.s,seed,r})
    assert.ok(posts.length>=10)
    for(const z of posts){
      assert.equal(legacyRegion(seed,r,z.i,z.j).type,'outpost')
      assert.ok(!areaName(z).includes('Outpost'))
    }
  }
  const far=charterTowns({...g.s,i:100003,j:-158349})
  assert.deepEqual(far,[],'the public directory stops at the ocean rim')
  const seen=wire(g.s.seen),cities=routeCities(g.s).filter(z=>z.type==='outpost')
  assert.deepEqual(g.s.seen,seen)
  assert.equal(g.s.realms[0].sites.length,7)
  assert.equal(new Set(cities.map(areaName)).size,cities.length)
  const roles=new Set(),buildings=new Set()
  for(const z of cities){
    g.jump(z.i,z.j)
    assert.equal(areaName(g.zone),areaName(z))
    assert.ok(foundingIssue(g.s,0,0).includes(areaName(z)))
    const c=cityInfo(g.s,g.zone)
    assert.ok(c.ruler&&c.law&&c.army&&c.faith&&c.shop&&c.tax)
    roles.add(c.role)
    const doors=g.zone.objects.filter(o=>o.doorway).map(o=>o.kind)
    assert.ok(doors.includes('bank')&&doors.includes('inn'))
    assert.ok(g.zone.objects.some(o=>o.sentry))
    buildings.add(doors.join('/'))
  }
  assert.ok(roles.size>4&&buildings.size>2)
})

test('guard offers daily requests and specialty goods, discounts and supplies survive reload',()=>{
  const g=play(),{s}=g
  const z=routeCities(s).find(z=>z.type==='outpost')
  g.jump(z.i,z.j)
  const guard=g.zone.objects.find(o=>o.sentry)
  Object.assign(s,{x:guard.x,y:guard.y})
  let dialog
  g.dialog=(title,body,buttons)=>{dialog={title,body,buttons}}
  g.use(guard)
  dialog.buttons.find(([label])=>label==='City hall')[1]()
  const c=cityInfo(s,g.zone)
  assert.match(dialog.body,new RegExp(c.shop))
  c.p.v.food=8
  s.workshop.rations=3
  const rep=s.realms[0].rep
  assert.ok(councilAction(g,'aid'))
  assert.equal(s.workshop.rations,0)
  assert.equal(c.p.v.food,26)
  assert.equal(s.realms[0].rep,rep+1)
  assert.ok(!councilAction(g,'aid'))
  const next=cityInfo(s,g.zone)
  assert.ok(next.duty<c.duty)
  assert.equal(next.record.favor,3)
  const lead=cityLead(s,g.zone)
  assert.ok(lead)
  const secret=g.at(lead.i,lead.j),site=secret.objects.find(o=>o.encounter===lead.kind&&!o.memorial)
  assert.equal(s.seen[secret.key],undefined)
  assert.ok(site)
  assert.equal(s.waystones[secret.key],undefined)
  s.bag.coin=next.cost-1
  assert.ok(!councilAction(g,'order'))
  s.bag.coin=next.cost
  const before=Object.fromEntries(Object.keys(c.goods).map(id=>[id,amount(s,id)]))
  assert.ok(councilAction(g,'order'))
  assert.equal(s.bag.coin,0)
  for(const [id,n] of Object.entries(c.goods))assert.equal(amount(s,id),before[id]+n)
  const h=new Game(wire(s)),restored=cityInfo(h.s,h.zone)
  assert.deepEqual(restored.record,next.record)
  assert.ok(restored.sold&&restored.relieved)
  h.s.bag.coin=500
  assert.ok(!councilAction(h,'order'))
  h.s.minutes+=1440
  assert.ok(councilAction(h,'order'))
  assert.equal(h.s.realms[0].sites.length,7)
})

test('routes require departure, an actual stop, fare, safety and a sufficient skill level',()=>{
  const g=play(),{s}=g
  const city=region(s.seed,s.r,...g.goals.city),haven=region(s.seed,s.r,0,-1)
  assert.ok(!takePassage(g,city,'sailing'))
  assert.ok(!takePassage(g,haven,'agility'))
  assert.ok(!takePassage(g,{...city,r:1},'caravan'))
  assert.ok(!takePassage(g,region(s.seed,0,...g.goals.cave),'caravan'))
  assert.ok(!validAtlasCommand(atlasCommand('passage',city,'free')))
  assert.ok(!validAtlasCommand(atlasCommand('passage',{...city,x:0,y:0},'caravan')))
  const atStart=s.minutes
  s.professions.sailing=skillThreshold(2)
  const fare=departures(g,city).find(t=>t.mode==='sailing')
  s.bag.coin=fare.price-1
  assert.ok(!takePassage(g,city,'sailing'))
  s.bag.coin++
  g.cd=1
  assert.ok(!takePassage(g,city,'sailing'))
  g.cd=0
  assert.equal(s.minutes,atStart)
  assert.ok(takePassage(g,city,'sailing'))
  assert.equal(s.bag.coin,0)
  assert.equal(s.minutes,atStart+fare.time)
  assert.equal(s.teleportReadyAt,0)
  assert.equal(s.waystones[city.key],undefined)
  assert.ok(!takePassage(g,city,'sailing'))
  g.jump(...g.goals.cave)
  s.professions.agility=skillThreshold(35)
  assert.ok(!takePassage(g,haven,'agility'))
  g.jump(0,0)
  assert.ok(takePassage(g,haven,'agility'))
  assert.equal(g.zone.type,'haven')
  assert.equal(s.bag.coin,0)
})

test('occupation raises provincial taxes and shuts the caravan road until liberation',()=>{
  const g=play(),s=g.s
  const z=routeCities(s).find(z=>z.type==='outpost'&&s.realms[0].sites.indexOf(cityInfo(s,z).p)>=3)
  const c=cityInfo(s,z)
  s.bag.coin=100
  c.p.v.rule='rival'
  assert.ok(cityInfo(s,z).duty>c.duty)
  assert.equal(takePassage(g,z,'caravan'),false)
  assert.equal(s.bag.coin,100)
  c.p.v.rule='realm'
  assert.equal(takePassage(g,z,'caravan'),true)
  assert.equal(g.zone.key,z.key)
})

test('host replays a fare exactly once, closes the map and retains the new city on reconnect',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'emberwake-route-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'engine.mjs'))
  await buildAuthority(file)
  const engine=await import(file)
  const g=play(),{s}=g
  const host=campaignHost(engine,wire(s))
  const z=routeCities(s).find(z=>z.type==='outpost')
  const command=atlasCommand('passage',z,'caravan')
  const open=[['key',true,'m',false],['key',false,'m',false]]
  assert.ok(validAtlasCommand(command))
  assert.ok(applyAtlasCommand(g,command))
  await host.play({seq:1,inputs:[...open,command,atlasCommand('passage',{r:0,i:0,j:0},'caravan')]})
  assert.equal(host.game.zone.key,z.key)
  assert.equal(host.state.bag.coin,s.bag.coin)
  assert.equal(host.state.minutes,s.minutes)
  const h=campaignHost(engine,wire(host.checkpoint()))
  assert.equal(h.game.zone.key,z.key)
  assert.equal(areaName(h.game.zone),areaName(z))
})

test('capital rulers match palace audiences and geographic landmarks match real bridges and dry passes',()=>{
  for(let r=0;r<4;r++){
    const g=new Game({...newGame(413),r})
    g.jump(...g.goals.city)
    const court=cityInfo(g.s,g.zone)
    assert.equal(court.ruler,g.zone.objects.find(o=>o.kind==='king').citizen.name)
  }
  for(const [i,j,dry] of [[0,0,false],[3,3,true]]){
    const z=region(413,0,i,j),c=roadLandmark(z)
    assert.equal(c.dry,dry)
    assert.equal(!!c.water,!dry)
    assert.match(c.name,dry?/Pass$/:/Bridge$/)
    const x=c.x-i*560,y=c.y-j*440
    assert.equal(terrainBlock(z,x,y),'')
    assert.equal(landscape(z,x,y),dry?'dirt':'wood')
  }
})
