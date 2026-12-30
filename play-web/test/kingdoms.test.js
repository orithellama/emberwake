import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {currentChapter,campaign,replies,address,placeName,engineStep,routeLock} from '../public/kingdoms.js'
import {chapter,tickChapter,unitedNeeds} from '../public/campaign.js'
import {branches,acceptOrder,duty,turnIn,trackCache} from '../public/orders.js'
import {launchIssue,ready} from '../public/airfield.js'
import {enterPlanet,returnToOrbit,access} from '../public/frontier.js'
import {fieldAction} from '../public/field-jobs.js'
import {monsters} from '../public/world.js'
import {questEntries} from '../public/quest-log.js'
import {trail} from '../public/trail.js'

const start=()=>newGame(413)
const ship=n=>({index:n<4?n:n-4,kind:n<4?'realm':'planet',name:placeName(n)})
const visit=(game,o)=>{
  assert.ok(o)
  Object.assign(game.s,{x:o.x,y:o.y})
  game.use(o)
}

test('Moth, helm, route and landing all wait for the story and the drive',()=>{
  const s=start(),g=new Game(s)
  s.gear.warp=1
  assert.ok(launchIssue(g))
  assert.equal(ready(s),false)
  s.inOrbit=true
  assert.equal(g.warp(1),false)
  assert.equal(enterPlanet(s,ship(4)),false)
  s.journey.step=engineStep
  assert.equal(ready(s),false)
  s.progress[0].boss=true
  assert.equal(ready(s),true)
  for(let i=0;i<20;i++)assert.equal(access(s,ship(i)).open,i<=1,placeName(i))
  assert.equal(enterPlanet(s,ship(4)),false)
  assert.ok(routeLock(s,19))
  assert.ok(routeLock(newGame(1),19))
})

test('all chapters have a usable objective, visit all 20 worlds and survive a reload',()=>{
  let s=start(),dialog,toast
  const emit=(k,v)=>{if(k==='dialog')dialog=v;if(k==='toast')toast=v}
  let g=new Game(s,emit)
  const visited=new Set()
  s.space={kit:{mask:true,dive:true,sub:true}}
  for(const [i,e] of campaign.entries()){
    const label=i+' '+e.name+' on '+placeName(e.world)
    assert.equal(s.journey.step,i,label)
    assert.equal(currentChapter(s),e)
    assert.ok(e.text&&e.task,label)
    for(const [,choice] of e.options||[])assert.ok(replies[choice],choice)
    if(address(s)!==e.world){
      if(i===engineStep){
        assert.equal(ready(s),false)
        Object.assign(s.bag,{wood:50,ore:50,crystal:20})
        g.craft('warp')
      }
      assert.ok(ready(s),label+' '+toast)
      if(Number.isInteger(s.frontier)){assert.ok(returnToOrbit(s));g=new Game(s,emit)}
      s.inOrbit=true
      const dest=ship(e.world)
      assert.ok(access(s,dest).open,label+' '+access(s,dest).reason)
      if(e.world>=4)assert.ok(enterPlanet(s,dest))
      else if(s.r!==e.world)assert.ok(g.warp(e.world),label)
      delete s.inOrbit;delete s.enteringOrbit
      g=new Game(s,emit)
    }
    visited.add(address(s))
    assert.equal(questEntries(g)[0].id,'main',label)
    const m=chapter(g)
    g.jump(...m.pos)
    if(e.depth)assert.ok(g.zone.objects.some(o=>o.expedition),label+' missing entrance')
    if(e.guardian)assert.ok(g.zone.objects.some(o=>o.kind==='dungeon'),label+' missing gate')
    if(e.depth||e.guardian)g.jump(...m.pos,0,80,e.depth?'deep'+e.depth:'dungeon')
    if(e.guardian){
      const enemy=g.zone.objects.find(o=>o.boss&&!o.gone)
      assert.ok(enemy,label)
      g.defeat(enemy)
    }else{
      const target=()=>g.zone.objects.find(o=>o.saga&&!o.fuse&&!o.gone&&(!e.sequence||o.index===s.journey.count))
      assert.ok(target(),label)
      for(let n=0;n<(e.waves||1);n++){
        const enemies=g.zone.objects.filter(o=>!o.gone&&(o.guardPost||e.depth&&monsters.includes(o.kind)))
        if(e.boss||e.waves)assert.ok(enemies.some(o=>o.guardPost),label)
        for(const enemy of enemies)g.defeat(enemy)
        if(e.waves){
          Object.assign(s,{x:target().x,y:target().y})
          tickChapter(g,8.1)
          assert.equal(s.journey.count,n+1,label)
        }
      }
      if(e.cost)Object.assign(s.bag,e.cost)
      if(e.water)s.ocean={abyss:e.water}
      if(e.work)for(let j=0;j<e.count;j++)fieldAction(g,['catch','defeat'].includes(e.work)?e.work:'harvest',{type:e.work})
      if(e.stealth){
        visit(g,target())
        assert.equal(s.journey.step,i)
        visit(g,g.zone.objects.find(o=>o.fuse))
        assert.ok(g.zone.blackout>g.time)
      }
      dialog=null
      if(e.sequence){
        visit(g,g.zone.objects.find(o=>o.saga&&o.index===1))
        assert.equal(s.journey.count,0)
        for(let j=0;j<3;j++)visit(g,target())
      }else{
        visit(g,target())
        const choice=dialog?.buttons?.[0]?.[1]
        assert.ok(choice,label+' '+(dialog?.body||toast))
        choice()
        choice()
      }
    }
    assert.equal(s.journey.step,i+1,label+' '+toast)
    s=JSON.parse(JSON.stringify(s))
    g=new Game(s,emit)
  }
  assert.equal(visited.size,20)
  assert.equal(s.ended,true)
  assert.equal(s.journey.ending,'emperor')
  assert.ok(unitedNeeds(s).length)
})

test('commissions require actual field work and a local turn-in, caches pay once',()=>{
  const s=start(),g=new Game(s),a=s.journey
  assert.equal(branches.length,25)
  for(let i=0;i<2;i++){
    acceptOrder(g,0)
    const job=duty(a,0)
    assert.equal(turnIn(g,0),false)
    for(let j=0;j<job.count;j++)fieldAction(g,job.type==='defeat'?'defeat':'harvest',{type:job.type})
    g.jump(...trail(s,job.place,64))
    assert.ok(turnIn(g,0))
  }
  trackCache(g,0)
  g.jump(s.pin.i,s.pin.j)
  const o=g.zone.objects.find(o=>o.cacheId)
  visit(g,o)
  visit(g,o)
  assert.equal(a.orders.research,1)
  assert.equal(a.rep.crown,12)
})

test('four endings persist and a divided kingdom cannot pick the united ending',()=>{
  for(const [i,ending] of ['emperor','liberator','sacrifice','united'].entries()){
    let dialog
    const s=start()
    s.journey.step=campaign.length-1
    s.r=3
    const g=new Game(s,(type,data)=>{if(type==='dialog')dialog=data})
    const marker=g.zone.objects.find(o=>o.saga)
    visit(g,marker)
    assert.equal(dialog.buttons.length,4) // three options and Return later
    if(ending==='united'){
      for(const faction in s.journey.rep)s.journey.rep[faction]=20
      s.journey.orders.opened=[0,2,4,6,8];s.journey.orders.research=5
      s.surfaces={0:{ocean:{sunken:4}}}
      const a=s.realms[0]
      a.d.charter=6;a.d.routes=[1];a.war=true
      s.estates[0]={plots:[{kind:'house'}]}
      assert.equal(unitedNeeds(s).length,1)
      a.war=false
      assert.deepEqual(unitedNeeds(s),[])
      visit(g,marker)
      assert.equal(dialog.buttons.length,5)
    }
    dialog.buttons[i][1]()
    const restored=new Game(JSON.parse(JSON.stringify(s)))
    assert.equal(restored.s.journey.ending,ending)
    assert.equal(restored.s.ended,true)
    assert.ok(!currentChapter(restored.s))
  }
})

test('infiltrations lock again when the power returns, and the patrol cannot be bypassed during an alarm',()=>{
  const s=start()
  s.journey.step=campaign.findIndex(e=>e.stealth)
  let dialog
  const g=new Game(s,(k,v)=>{if(k==='dialog')dialog=v})
  g.jump(...chapter(g).pos)
  const fuse=g.target(),door=g.zone.objects.find(o=>o.saga&&!o.fuse)
  assert.ok(fuse.fuse)
  g.zone.patrolUntil=g.time+3
  visit(g,fuse)
  assert.equal(g.target(),fuse)
  g.time+=4
  visit(g,fuse)
  assert.equal(g.target(),door)
  g.time+=13
  visit(g,door)
  assert.equal(dialog,undefined)
  assert.equal(g.target(),fuse)
})

function searchlights(game){
  const arcs=[]
  game.paintMission({
    save(){},restore(){},translate(){},beginPath(){},moveTo(){},closePath(){},stroke(){},fill(){},fillRect(){},strokeText(){},fillText(){},
    arc(x,y,r,from,to){arcs.push({x,y,r,from,to})}
  },0,0)
  return arcs
}

test('patrol detection matches the visible searchlights through a complete sweep',()=>{
  const s=start()
  s.journey.step=campaign.findIndex(e=>e.stealth)
  const g=new Game(s)
  g.jump(...chapter(g).pos)
  g.takeHit=()=>{}
  for(let t=0;t<8;t+=.25){
    g.time=s.huntTime=t
    const arcs=searchlights(g)
    assert.equal(arcs.length,2)
    for(const b of arcs){
      const mid=(b.from+b.to)/2
      for(const [angle,d] of [[mid,80],[b.from-.04,80],[b.to+.04,80],[mid,b.r+2]]){
        s.x=b.x+Math.cos(angle)*d
        s.y=b.y+Math.sin(angle)*d
        const visible=arcs.some(a=>Math.hypot(s.x-a.x,s.y-a.y)<a.r&&
          Math.cos(Math.atan2(s.y-a.y,s.x-a.x)-(a.from+a.to)/2)>Math.cos((a.to-a.from)/2))
        g.zone.patrolUntil=0
        tickChapter(g,.2)
        assert.equal(g.zone.patrolUntil>t,visible,'Beam at '+t+'s, '+Math.round(s.x)+','+Math.round(s.y))
      }
    }
  }
})

test('a correction keeps the patrol phase and only the remaining blackout time',()=>{
  const s=start()
  s.journey.step=campaign.findIndex(e=>e.stealth)
  const g=new Game(s)
  g.jump(...chapter(g).pos)
  g.time=s.huntTime=7
  const copy=()=>new Game(structuredClone(s))
  assert.deepEqual(searchlights(copy()),searchlights(g))
  visit(g,g.target())
  g.time=s.huntTime=15
  const restored=copy()
  assert.equal(restored.zone.blackout-restored.time,4)
  assert.deepEqual(searchlights(restored),[])
  assert.ok(!restored.target().fuse)
  restored.time+=4
  restored.s.huntTime+=4
  assert.equal(searchlights(restored).length,2)
  assert.ok(restored.target().fuse)
})

test('the alarm clears in shade and cannot retrigger while the lights are off',()=>{
  const s=start()
  s.journey.step=campaign.findIndex(e=>e.stealth)
  const g=new Game(s)
  g.jump(...chapter(g).pos)
  const beam=searchlights(g)[0],angle=(beam.from+beam.to)/2
  s.x=beam.x+Math.cos(angle)*30
  s.y=beam.y+Math.sin(angle)*30
  tickChapter(g,1/30)
  assert.equal(g.zone.patrolUntil,3)
  g.time=s.huntTime=2
  const resumed=new Game(structuredClone(s))
  assert.equal(resumed.zone.patrolUntil,1)
  visit(resumed,resumed.target())
  assert.equal(resumed.zone.blackout,0)
  resumed.s.x=-200;resumed.s.y=130
  resumed.time++;resumed.s.huntTime++
  tickChapter(resumed,1/30)
  visit(resumed,resumed.target())
  assert.equal(resumed.zone.blackout,13)
  for(let i=1;i<360;i++){
    resumed.time=1+i/30
    resumed.s.huntTime=3+i/30
    resumed.s.x=beam.x+1;resumed.s.y=beam.y
    tickChapter(resumed,1/30)
    assert.ok(resumed.zone.patrolUntil<=resumed.time)
    assert.deepEqual(searchlights(resumed),[])
  }
})

test('the first raid remembers a risky decision, and standing outside the post cannot finish a wave',()=>{
  const s=start()
  s.journey.step=1
  s.journey.choices={child:'fight'}
  const g=new Game(s)
  g.jump(...chapter(g).pos)
  const guards=g.zone.objects.filter(o=>o.guardPost)
  assert.equal(guards.length,3)
  guards.forEach(o=>g.defeat(o))
  const marker=g.zone.objects.find(o=>o.saga)
  Object.assign(s,{x:marker.x-90,y:marker.y})
  tickChapter(g,12)
  assert.equal(s.journey.count,0)
  Object.assign(s,{x:marker.x,y:marker.y})
  tickChapter(g,7.9)
  assert.equal(s.journey.count,0)
  tickChapter(g,.2)
  assert.equal(s.journey.count,1)
  const restored=new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(restored.s.journey.count,1)
  assert.ok(restored.zone.objects.some(o=>o.guardPost&&!o.gone))
})

test('ordinary village mail and the old shrine cannot skip Act I',()=>{
  const s=start(),g=new Game(s)
  g.jump(...g.goals.village)
  visit(g,g.zone.objects.find(o=>o.kind==='letter'&&!o.saga))
  assert.equal(g.p.letter,true)
  for(const k of ['cave','dungeon']){
    g.jump(...g.goals[k],0,60,k)
    visit(g,g.zone.objects.find(o=>o.kind==='shrine'))
    assert.ok(!g.p[k])
  }
  assert.equal(s.journey.step,0)
  assert.equal(ready(s),false)
})

test('all five orders can issue, settle and pay out their cases on the right planets',()=>{
  const worlds=new Set(),caches=new Set()
  for(const [i,[world,name]] of branches.entries()){
    const s=start()
    s.journey.step=campaign.length
    s.gear.warp=1
    s.progress[0].boss=true
    s.space={kit:{mask:true}}
    let g=new Game(s)
    if(world>=4){
      s.inOrbit=true
      assert.ok(enterPlanet(s,ship(world)))
      g=new Game(s)
    }else if(world)g.jump(0,0,0,0,'',world)
    worlds.add(address(s))
    const a=s.journey
    for(let j=0;j<5;j++){
      const d=duty(a,i)
      acceptOrder(g,i)
      const kind=['ore','tree','shroom','flower'].includes(d.type)?'harvest':
        ['deep','night'].includes(d.type)?'defeat':d.type
      if(d.type==='deep')g.jump(...g.goals.cave,0,64,'cave')
      if(d.type==='night')s.minutes=1310
      for(let n=0;n<d.count;n++)fieldAction(g,kind,{type:d.type})
      g.jump(...(g.goals[d.place]||[0,0]))
      assert.ok(turnIn(g,i),name+' · '+d.action)
      if(j===1||j===4){
        const id=2*i+Number(j===4)
        trackCache(g,id)
        assert.ok(s.pin.i||s.pin.j,name)
        g.jump(s.pin.i,s.pin.j)
        visit(g,g.zone.objects.find(o=>o.cacheId))
        assert.ok(a.orders.opened.includes(id))
        caches.add(id)
      }
    }
    assert.equal(duty(a,i),null)
  }
  assert.equal(worlds.size,20)
  assert.equal(caches.size,50)
})
