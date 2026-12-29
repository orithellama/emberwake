import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {expeditionSites,expeditionEntries,coachDeal,tickTrail} from '../public/expeditions.js'
import {weather} from '../public/climate.js'

function run(save=newGame(413)){
  const g=new Game(save)
  g.emit=(kind,value)=>{if(kind==='dialog')g.prompt=value}
  g.visit=key=>{
    const site=expeditionSites(g.s).find(a=>a.kind===key)
    g.jump(site.i,site.j)
    return g.zone.objects.find(o=>o.trail===key)
  }
  g.touch=o=>{
    g.prompt=null
    Object.assign(g.s,{x:o.x,y:o.y+8})
    g.use(o)
    return g.prompt
  }
  g.choose=text=>g.prompt.buttons.find(([label])=>label===text)[1]()
  return g
}

test('each chart has eight distinct land sites and survives reload',()=>{
  for(const seed of [413,7,50]){
    const g=run(newGame(seed)),sites=expeditionSites(g.s)
    assert.equal(sites.length,8)
    assert.equal(new Set(sites.map(a=>a.i+','+a.j)).size,8)
    for(const {kind} of sites)assert.ok(g.visit(kind),kind+' '+seed)
    assert.deepEqual(expeditionSites(structuredClone(g.s)),sites)
  }
})

test('ship chart reveals a buried reward once, including a previously visited cell',()=>{
  const g=run(),a=g.s.drops.starheart
  assert.equal(g.visit('cache').gone,true)
  assert.equal(expeditionEntries(g).find(e=>e.id==='trail-cache').target,null)
  g.touch(g.visit('wreck'))
  g.choose('Pin treasure')
  const p=expeditionSites(g.s).find(a=>a.kind==='cache')
  assert.equal(g.s.pin.i,p.i)
  const o=g.visit('cache')
  assert.equal(o.gone,false)
  g.touch(o)
  g.choose('Dig it up')
  g.choose('Dig it up')
  assert.equal(g.s.drops.starheart,a+1)
  assert.equal(run(structuredClone(g.s)).visit('cache').gone,true)
})

test('castle cellar persists, uses a local clue and exits back at its own door',()=>{
  let g=run()
  const castle=g.visit('castle')
  g.touch(castle)
  const {i,j,x,y}=g.s
  g.choose('Descend')
  assert.ok(g.zone.crypt)
  g=run(structuredClone(g.s))
  assert.ok(g.zone.crypt)
  const key=['Gull','Stag','Hare'][g.zone.seed%3]
  assert.ok(g.touch(g.zone.objects.find(o=>o.trail==='inscription')).body.includes(key.toLowerCase()))
  g.touch(g.zone.objects.find(o=>o.trail==='vault'))
  const coins=g.s.bag.coin
  g.choose(key)
  assert.equal(g.s.bag.coin,coins+65)
  g.leaveRoom()
  assert.deepEqual([g.s.i,g.s.j,g.s.x,g.s.y],[i,j,x,y])
})

test('stone sequence resets on a mistake, relights on save and yields one pearl',()=>{
  let g=run()
  const order=g.touch(g.visit('temple')).body.split('\n\n')[1].split(' → ').map(label=>['Moon','Sun','Wave'].indexOf(label))
  const stone=n=>g.zone.objects.find(o=>o.trail==='stone'&&o.rune===n)
  g.touch(stone(order[0]))
  assert.ok(stone(order[0]).lit)
  g.touch(stone(order[0]))
  assert.equal(stone(order[0]).lit,false)
  g.touch(stone(order[0]))
  g=run(structuredClone(g.s))
  assert.ok(stone(order[0]).lit)
  const pearls=g.s.drops.pearl
  g.touch(stone(order[1]))
  g.touch(stone(order[2]))
  g.touch(stone(order[2]))
  assert.equal(g.s.drops.pearl,pearls+1)
})

test('a rescue costs supplies and leaves the traveller safe',()=>{
  const g=run(),o=g.visit('pilgrim'),n=g.s.bag.potion
  g.touch(o)
  g.choose('Give tonic')
  assert.equal(g.s.bag.potion,n-1)
  assert.ok(o.gone)
  assert.equal(run(structuredClone(g.s)).visit('pilgrim').gone,true)
})

test('stormglass grows during bad weather and trades only at night',()=>{
  const g=run(),deposit=g.visit('glass')
  g.s.x=deposit.x;g.s.y=deposit.y
  while(weather(g.s)==='clear'&&g.s.minutes<5000)g.s.minutes+=90
  tickTrail(g)
  assert.ok(deposit.lit)
  g.touch(deposit)
  g.touch(deposit)
  assert.equal(g.s.stormglass,1)
  const broker=g.visit('moon')
  g.s.minutes=720
  assert.equal(g.touch(broker).buttons,undefined)
  g.s.minutes=1080
  const coins=g.s.bag.coin
  g.touch(broker)
  g.choose('1 for 22 crowns')
  assert.equal(g.s.stormglass,0)
  assert.equal(g.s.bag.coin,coins+22)
})

test('red frontier contract needs three real kills and pays once per day',()=>{
  const g=run(),banner=g.visit('rift')
  const enemies=g.zone.objects.filter(o=>o.wildDanger&&!o.gone)
  assert.ok(enemies.length>=3)
  for(const enemy of enemies.slice(0,3))g.defeat(enemy)
  const hearts=g.s.drops.starheart
  g.touch(banner);g.touch(banner)
  assert.equal(g.s.drops.starheart,hearts+1)
})

for(const action of ['Rob','Defend'])test('caravan '+action+' contract survives interrupted combat',()=>{
  let g=run()
  const site=g.visit('glass')
  const coach={kind:'market',caravan:true,x:site.x+12,y:site.y}
  g.zone.objects.push(coach)
  Object.assign(g.s,{x:site.x,y:site.y})
  coachDeal(g,coach)
  g.choose(action)
  const guards=()=>g.zone.objects.filter(e=>e.ambush!=null&&!e.gone)
  assert.equal(guards().length,2)
  g.defeat(guards()[0])
  g=run(structuredClone(g.s))
  assert.equal(guards().length,1)
  const rep=g.s.realms[0].rep
  g.defeat(guards()[0])
  assert.equal(g.s.realms[0].rep,rep+(action==='Rob'?-9:4))
  assert.ok(g.s.expeditions.p0.ride.paid)
})

test('ocean coasts support complete sites even when their centre is submerged',async()=>{
  const {surveys}=await import('../public/starfields.js')
  const {planetSeed}=await import('../public/frontier.js')
  for(const frontier of [0,14]){
    const g=run({...newGame(planetSeed(413,frontier)),r:surveys[frontier].palette,frontier})
    for(const {kind} of expeditionSites(g.s)){
      assert.ok(g.visit(kind))
      if(kind==='temple')assert.equal(g.zone.objects.filter(o=>o.trail==='stone').length,3)
    }
  }
})

test('camera follows only position through walking, turning and stopping',async()=>{
  const {cameraOrigin}=await import('../public/art/combat-light.js')
  const g={s:{x:-20.5,y:9.25},zone:{},fx:[],walking:true,time:0}
  for(const [w,h] of [[577,325],[410,266]]){
    const anchor=[Math.round(w/2),Math.round(h*.53)]
    for(const face of [[1,0],[0,1],[-1,-1],[0,0]]){
      const before=cameraOrigin(g,w,h)
      g.walking=face.some(Boolean)
      g.face=face
      for(let frame=0;frame<30;frame++){
        g.time+=1/30
        const [x,y]=cameraOrigin(g,w,h)
        if(frame===0||!g.walking)assert.deepEqual([x,y],before)
        assert.deepEqual([Math.round(g.s.x+x),Math.round(g.s.y+y)],anchor)
        g.s.x+=face[0]*2.25
        g.s.y+=face[1]*2.25
      }
    }
  }
})

test('combat recoil remains separate from build, dialogue and interior framing',async()=>{
  const {cameraOrigin}=await import('../public/art/combat-light.js')
  const g={s:{x:20,y:-15},zone:{},fx:[{slam:true,x:20,y:-14,nova:40,ttl:.5,life:.47}]}
  assert.deepEqual(cameraOrigin(g,600,500),[280,282])
  assert.deepEqual(cameraOrigin(g,600,500,true),[280,280])
  g.buildCamera={x:-30,y:10}
  assert.deepEqual(cameraOrigin(g,600,500),[330,255])
  delete g.buildCamera
  g.zone={shop:'bank'}
  assert.deepEqual(cameraOrigin(g,600,500),[300,265])
  g.zone={cabin:true}
  assert.deepEqual(cameraOrigin(g,600,500),[300,250])
})
