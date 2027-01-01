import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildAuthority} from '../scripts/build-authority.js'
import {campaignHost} from '../online/campaign.js'
import {Game,newGame} from '../public/game.js'
import {campaign} from '../public/kingdoms.js'
import {chapter} from '../public/campaign.js'
import {checkInterval,fingerprint,stepMs,stepsPerSecond} from '../public/campaign-input.js'
import {predictionCheck} from '../public/encounter.js'
import {isThreat} from '../public/world.js'
import {huntDelay} from '../public/respawn.js'

const wire=value=>JSON.parse(JSON.stringify(value))
const brood=g=>g.zone.objects.find(o=>o.profile?.id==='brood'&&!o.gone)
const hatchlings=g=>g.zone.objects.filter(o=>o.retinue&&!o.gone)
  .map(({id,hp,x,y})=>({id,hp,x,y}))
const attacks=count=>Array.from({length:count},()=>['step',0,0,true])

test('Broodmother survives a delayed correction and rejoin, then awards one kill',async t=>{
  // Bundle the current headless controls without relying on a previous release.
  const dir=await mkdtemp(join(tmpdir(),'emberwake-engine-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'engine.mjs'))
  await buildAuthority(file)
  const engine=await import(file)
  let now=0
  const joinSeat=state=>campaignHost(engine,wire(state),()=>now,ms=>{now+=ms})

  const s=newGame(413)
  s.journey.step=campaign.findIndex(e=>e.boss==='brood')
  s.level=60
  s.mastery={sword:48*59**2} // Swordsmanship 60, independently of courier level
  s.gear.shield=1
  s.gear.blade=3
  const start=new Game(s)
  s.hp=start.max
  start.jump(...chapter(start).pos)
  const boss=brood(start)
  // Isolate this kill count from the region's wandering patrol. Use normal
  // respawn timers so the host and client both load the same cleared path.
  for(const o of start.zone.objects)if(isThreat(o)&&o!==boss&&!o.guardPost){
    s.changes[o.id]={returnAt:s.huntTime+huntDelay}
  }
  Object.assign(s,{x:boss.x,y:boss.y-10})
  const host=joinSeat(s)
  const predicted=Game.resume(wire(s))
  brood(predicted).hp-- // Only boss health drifts. The pilot save still matches.
  async function send(seq,count){
    const inputs=attacks(count)
    for(const [,x,y,held] of inputs)predicted.tick(stepMs/1000,x,y,held)
    now+=count*stepMs
    return wire(await host.play(wire({seq,inputs,check:predictionCheck(predicted)})))
  }
  for(let seq=1;seq<checkInterval;seq++)await send(seq,1)
  const late=await send(checkInterval,1)
  assert.equal(fingerprint(predicted.s),fingerprint(host.state))
  assert.ok(late.state)
  // Six further frames were predicted during the 200 ms round trip. Apply
  // the follow-up correction at that input boundary, as the browser does.
  const reply=await send(checkInterval+1,6)
  assert.ok(reply.state)
  const client=Game.resume(wire(reply.state))
  const live=brood(host.game),corrected=brood(client)
  assert.equal(predictionCheck(client),reply.check)
  assert.ok(live.hp>0&&live.hp<live.max&&live.warning)
  assert.ok(brood(Game.resume(wire(late.state))).hp>live.hp)
  assert.equal(corrected.hp,live.hp)
  assert.equal(corrected.plating,live.plating)
  assert.deepEqual(corrected.warning,wire(live.warning))
  assert.ok(client.fx.includes(corrected.warning))

  const follow=attacks(14)
  await host.play(wire({seq:checkInterval+2,inputs:follow}))
  for(const [,x,y,held] of follow)client.tick(stepMs/1000,x,y,held)
  assert.equal(brood(client).hp,live.hp)
  assert.equal(hatchlings(host.game).length,2)
  assert.deepEqual(hatchlings(client),hatchlings(host.game))

  const resumed=joinSeat(host.checkpoint())
  assert.equal(brood(resumed.game).hp,live.hp)
  assert.deepEqual(hatchlings(resumed.game),hatchlings(host.game))
  for(let seq=1;seq<=15&&brood(resumed.game);seq++){
    await resumed.play(wire({seq,inputs:attacks(stepsPerSecond)}))
  }
  assert.equal(resumed.state.changes[boss.id],1)
  assert.equal(resumed.state.kills,s.kills+1)
  assert.ok(resumed.state.bag.coin>=s.bag.coin+Math.floor(boss.max/25))
  const cleared=joinSeat(resumed.checkpoint())
  assert.ok(!brood(cleared.game))
  assert.equal(cleared.state.kills,resumed.state.kills)
  assert.equal(cleared.state.bag.coin,resumed.state.bag.coin)
  assert.ok(cleared.game.zone.objects.some(o=>o.saga===boss.guardPost))
})
