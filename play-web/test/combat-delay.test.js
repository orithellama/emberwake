import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {checkInterval,fingerprint,stepMs,stepsPerSecond} from '../public/campaign-input.js'
import {population,surfaceReplica} from '../public/living.js'
import {overworld} from '../online/overworld.js'
import {huntDelay} from '../public/respawn.js'

function encounter(){
  const g=new Game(newGame(413))
  g.jump(1,0,45,-82)
  return g
}
const slime=g=>[...population(g).values()].find(s=>s.kind==='slime').o

test('rebuilding after a correction uses fresh foes and leaves normal updates intact',()=>{
  const seat=overworld(null,()=>500000).seat({id:'player'},()=>true)
  const host=encounter(),client=encounter(),mirror=surfaceReplica()
  seat.before(host)
  seat.after(host)
  mirror.receive(client,seat.sync())
  assert.equal(seat.sync(),undefined)
  const before=mirror.checkpoint(client)
  host.hit(slime(host),1000,'blade')
  seat.after(host)
  const corrected=encounter()
  mirror.attach(corrected,seat.sync(true))
  assert.ok(slime(corrected).gone)
  const ordinary=seat.sync()
  assert.ok(ordinary.down.includes(slime(host).id))
  mirror.receive(corrected,ordinary,before)
  assert.ok(slime(corrected).gone)
})

for(const delay of [2,6,12]){
  test('held attacks stay in sync with '+Math.round(delay*stepMs)+' ms of latency',()=>{
    let tick=0
    const world=overworld(null,()=>500000+tick*stepMs)
    const seat=world.seat({id:'player'},()=>true)
    const host=encounter(),client=encounter(),mirror=surfaceReplica()
    seat.before(host)
    seat.after(host)
    mirror.attach(client)
    mirror.receive(client,seat.sync())
    const target=slime(client)
    const batch=3,dt=stepMs/1000
    let lastSent,flight,nextPoll=Math.ceil(250/stepMs)
    for(tick=1;tick<=10*stepsPerSecond;tick++){
      client.tick(dt,0,0,true)
      if(tick%batch===0){
        lastSent=mirror.checkpoint(client)
        seat.before(host)
        for(let i=0;i<batch;i++)host.tick(dt,0,0,true)
        seat.after(host)
      }
      // Sync follows the last complete input batch. The browser continues
      // to predict movement and attacks while this response is in flight.
      if(tick===nextPoll)flight={packet:structuredClone(seat.sync()),checkpoint:lastSent,at:tick+delay}
      if(tick===flight?.at){
        const {hp,gone,x,y}=target
        mirror.receive(client,flight.packet,flight.checkpoint)
        assert.equal(target.gone,gone,'A late snapshot revived a defeated slime')
        assert.equal(target.hp,hp,'A late snapshot undid predicted damage')
        assert.deepEqual([target.x,target.y],[x,y],'A late snapshot rewound the chase')
        nextPoll=tick+Math.ceil(250/stepMs)
      }
      if(tick%(batch*checkInterval)===0)assert.equal(fingerprint(client.s),fingerprint(host.s))
    }
    assert.equal(host.s.kills,1)
    assert.equal(client.s.kills,1)
    assert.equal(client.s.hp,host.s.hp)
    assert.ok(target.gone)
  })
}

test('only a snapshot covering a predicted kill can overturn it',()=>{
  let now=500000
  const seat=overworld(null,()=>now).seat({id:'player'},()=>true)
  const host=encounter(),client=encounter(),mirror=surfaceReplica()
  seat.before(host)
  seat.after(host)
  mirror.receive(client,seat.sync())
  const target=slime(client)
  now+=3000
  const before=mirror.checkpoint(client),stale=seat.sync()
  client.hit(target,1000,'blade')
  assert.ok(target.gone)
  mirror.receive(client,stale,before)
  assert.ok(target.gone,'The stale packet revived a defeated slime')

  // The host never registered this strike. Its next complete snapshot
  // must still restore the slime after the input batch has been sent.
  now+=3000
  mirror.receive(client,seat.sync(),mirror.checkpoint(client))
  assert.equal(target.gone,false)
  assert.equal(target.hp,target.max)
})

test('a prediction checkpoint still accepts another player’s damage, defeat and the real respawn',()=>{
  let now=500000
  const world=overworld(null,()=>now)
  const host=encounter(),other=encounter(),client=encounter(),mirror=surfaceReplica()
  const seat=world.seat({id:'player'},()=>true),peer=world.seat({id:'other'},()=>true)
  seat.before(host)
  seat.after(host)
  mirror.receive(client,seat.sync())
  const target=slime(client),victim=slime(other)
  for(const damage of [5,1000]){
    const checkpoint=mirror.checkpoint(client)
    peer.before(other)
    other.hit(victim,damage,'blade')
    peer.after(other)
    mirror.receive(client,seat.sync(),checkpoint)
    if(damage===5){
      assert.ok(target.hp<target.max)
      assert.equal(target.hp,victim.hp)
    }
  }
  assert.ok(target.gone)
  assert.equal(client.s.kills,0)
  const checkpoint=mirror.checkpoint(client)
  now+=huntDelay*1000
  mirror.receive(client,seat.sync(),checkpoint)
  assert.equal(target.gone,false)
  assert.equal(target.hp,target.max)
})
