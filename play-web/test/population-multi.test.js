import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildAuthority} from '../scripts/build-authority.js'
import {memoryStore} from '../online/memory.js'
import {hostWorlds} from '../online/worlds.js'
import {Game,newGame} from '../public/game.js'
import {Expedition} from '../public/space.js'
import {campaign} from '../public/kingdoms.js'
import {enterPlanet,returnToOrbit,planetSeed} from '../public/frontier.js'
import {worlds} from '../public/lore.js'
import {surveys} from '../public/starfields.js'
import {region,areaName} from '../public/world.js'
import {atlasCommand} from '../public/atlas-input.js'
import {departures} from '../public/passage.js'
import {skillThreshold} from '../public/progression.js'

const seed=413
const launch=g=>new Expedition(g).bodies
const visiting=(g,index)=>launch(g).find(body=>body.id==='planet'+index)
const controls=[['key',true,'m',false],['key',false,'m',false]]
const play=(seat,seq,inputs)=>seat.rpc({op:'play',seq,inputs})
const identity=s=>s.frontier==null?s.r:worlds.length+s.frontier

function fixture(planet){
  const index=planet-worlds.length
  let g=new Game({...newGame(seed),r:index<0?planet:0,journey:{step:campaign.length}})
  g.s.gear.warp=1
  for(const progress of g.s.progress)progress.boss=true
  g.s.professions.agility=g.s.professions.sailing=skillThreshold(35)
  if(index>=0){
    g.s.inOrbit=true
    const body=visiting(g,index)
    g.s.space.kit.mask=true
    assert.ok(enterPlanet(g.s,body))
    g=new Game(g.s)
  }
  return g
}

async function seedPilots(store){
  const pilots=[]
  for(let planet=0;planet<worlds.length+surveys.length;planet++){
    const g=fixture(planet),s=g.s
    const city=region(s.seed,s.r,...g.goals.city,s.frontier)
    const names=['caravan','sailing','agility','caravan','agility']
    for(const mode of names){
      const id='Pilot'+pilots.length,coin=150+pilots.length
      const ticket=departures(g,city).find(t=>t.mode===mode)
      assert.ok(ticket&&!ticket.issue,id+' · '+mode)
      // Seed fixtures before a server owns the world. No pilot state or
      // inventory is supplied to the server once the simulation begins.
      await store.join(1,'fixtures',id,id,id)
      await store.saveCampaign(id,{...s,bag:{...s.bag,coin}})
      await store.leave(id)
      pilots.push({planet,id,city,mode,coin:coin-ticket.price,time:s.minutes+ticket.time,capital:s.realms[s.r].sites[0].name})
    }
  }
  return pilots
}

test('100 simultaneous pilots on 20 planets retain separate rosters, fares and maps after a world restart',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'emberwake-population-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'engine.mjs'))
  await buildAuthority(file)
  const engine=await import(file),store=memoryStore([1])
  const pilots=await seedPilots(store)
  assert.equal(pilots.length,100)
  const boot=()=>hostWorlds({store,ids:[1],engine,onFault:assert.fail})
  let server=await boot()
  const joinAll=()=>Promise.all(pilots.map(({id})=>server.worlds.get(1).join(id,id)))
  async function checkPeers(seats){
    await Promise.all(seats.map(async(seat,k)=>{
      const {online,players}=await seat.rpc({op:'sync'})
      assert.equal(online,100)
      assert.equal(players.length,4,pilots[k].id)
      assert.deepEqual(players.map(p=>p.name).sort(),pilots.filter((p,i)=>i!==k&&p.planet===pilots[k].planet).map(p=>p.id).sort())
      assert.ok(players.every(p=>identity(p.pos)===pilots[k].planet))
    }))
  }
  try{
    let seats=await joinAll()
    assert.equal(new Set(seats.map(s=>s.pilotId)).size,100)
    await assert.rejects(server.worlds.get(1).join('overflow','Overflow'),{status:409})
    await Promise.all(seats.map(seat=>play(seat,1,[['step',1,0,false],['step',1,0,false]])))
    await checkPeers(seats)
    await Promise.all(seats.map((seat,k)=>{
      const p=pilots[k]
      return play(seat,2,[...controls,atlasCommand('save',null,p.id),atlasCommand('passage',p.city,p.mode)])
    }))
    await checkPeers(seats)
    await server.prepareUpdate()
    await server.close()
    seats=null
    server=await boot()
    const restored=await joinAll()
    for(const [k,seat] of restored.entries()){
      const p=pilots[k],s=seat.welcome.campaign
      assert.equal(identity(s),p.planet)
      assert.equal(s.seed,p.planet<4?seed:planetSeed(seed,p.planet-4))
      assert.deepEqual([s.i,s.j],[p.city.i,p.city.j])
      assert.equal(s.bag.coin,p.coin)
      assert.equal(Math.floor(s.minutes),p.time)
      assert.equal(s.teleportReadyAt,0)
      assert.deepEqual(s.waypoints.map(w=>w.name),[p.id])
      assert.ok(s.seen[p.city.key])
      assert.equal(s.waystones[p.city.key],undefined)
      const g=Game.resume(structuredClone(s))
      assert.equal(areaName(g.zone),p.capital)
      if(p.planet<worlds.length)continue
      const index=g.s.frontier
      assert.ok(returnToOrbit(g.s))
      assert.equal(g.s.seed,seed)
      assert.equal(g.s.waypoints.length,0)
      assert.ok(enterPlanet(g.s,visiting(g,index)))
      assert.equal(g.s.seed,s.seed)
      assert.equal(g.s.bag.coin,p.coin)
      assert.deepEqual(g.s.waypoints,s.waypoints)
      assert.ok(g.s.seen[p.city.key])
    }
    await Promise.all(restored.map(seat=>play(seat,1,[['step',-1,0,false]])))
    await checkPeers(restored)
    await Promise.all(restored.map(seat=>seat.leave()))
    assert.equal((await store.worlds())[0].online,0)
  }finally{await server.close()}
})
