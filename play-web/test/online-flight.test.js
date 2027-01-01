import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildAuthority} from '../scripts/build-authority.js'
import {campaignHost} from '../online/campaign.js'
import {newGame} from '../public/game.js'
import {engineStep} from '../public/kingdoms.js'
import {besideShip} from '../public/airfield.js'
import {stepsPerSecond} from '../public/campaign-input.js'

// Run the actual campaign bundle with the same sequence of controls as a
// connected pilot. Resolve button indices from the rendered menu each time.
async function world(t){
  const dir=await mkdtemp(join(tmpdir(),'emberwake-flight-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'engine.mjs'))
  await buildAuthority(file)
  const {engine,template}=await import(file)
  return state=>{
    let now=0,seq=0,document
    const host=campaignHost({template,engine(env,boot){
      document=env.document
      return engine(env,boot)
    }},JSON.parse(JSON.stringify(state)),()=>now,ms=>{now+=ms})
    const send=(...inputs)=>host.play({seq:++seq,inputs})
    const key=(name,down=true)=>['key',down,name,false]
    const press=name=>send(key(name),key(name,false))
    const click=label=>{
      const root=document.querySelector('.voyage,.flight')||document.querySelector('#modal')
      const index=[...root.querySelectorAll('button')].findIndex(n=>n.textContent===label)
      assert.ok(index>=0,'Missing button '+label)
      return send(['control',root.id==='modal'?0:2,0,index,'click',null,0,500,500,1,false])
    }
    const frames=async n=>{
      for(;n>0;n-=stepsPerSecond)await send(...Array(Math.min(n,stepsPerSecond)).fill(['step',0,0,false]))
    }
    return {host,send,key,press,click,frames}
  }
}

test('authoritative ship controls retain a new berth and resume orbit across reconnects',async t=>{
  const connect=await world(t)
  const s=newGame(413)
  Object.assign(s,{x:-94,y:-38})
  s.journey.step=engineStep
  s.progress[0].boss=true
  s.gear.warp=1
  const a=connect(s)
  await a.press('e')
  await a.click('Board')
  assert.equal(a.host.state.inside,'cabin')
  await a.press('n')
  await a.click('Take off')
  await a.frames(33)
  await a.send(a.key('d'))
  await a.frames(10)
  await a.send(['release'])
  await a.frames(30)
  await a.click('Land')
  await a.frames(33)
  const berth={r:0,i:0,j:0,x:-34,y:-62}
  assert.deepEqual(a.host.state.parking,berth)
  const b=connect(a.host.checkpoint())
  assert.ok(besideShip(b.host.game))
  assert.deepEqual([b.host.state.x,b.host.state.y],[-34,-38])
  await b.press('n')
  await b.click('Take off')
  await b.frames(33)
  await b.press(' ')
  await b.frames(112)
  assert.equal(b.host.state.inOrbit,true)
  assert.deepEqual(b.host.state.overflight,berth)
  await b.send(b.key(' '))
  await b.frames(3)
  await b.send(b.key(' ',false))
  await b.click('Chart')
  const clock=b.host.state.space.clock
  await b.click('Descend') // blocked by the chart
  await b.send(['pilot','chart','warp','realm3'])
  await b.frames(40)
  assert.equal(b.host.state.space.clock,clock)
  assert.equal(b.host.state.r,0)
  await b.send(['pilot','chart','close',''])
  await b.frames(3)
  assert.ok(b.host.state.space.clock>clock)
  const c=connect(b.host.checkpoint())
  await c.click('Descend')
  await c.frames(112)
  await c.send(['pilot','stick',-1,0])
  await c.frames(10)
  await c.send(['pilot','stick',0,0])
  await c.frames(30)
  await c.send(['pilot','aim',94,0])
  await c.frames(18)
  await c.press('e')
  await c.frames(35)
  assert.ok(!c.host.state.inOrbit&&!c.host.state.overflight)
  assert.deepEqual(c.host.state.parking,{...berth,x:0})
  assert.ok(besideShip(c.host.game))

  const d=connect(b.host.checkpoint())
  const initialX=d.host.state.space.x
  await d.press('m')
  await d.send(['pilot','chart','course','port'])
  await d.frames(10)
  assert.notEqual(d.host.state.space.x,initialX)
  await d.press('m')
  await d.send(['pilot','chart','warp','realm1'])
  await d.frames(32)
  await d.click('Skip ›')
  assert.equal(d.host.state.r,1)
  assert.ok(d.host.state.inOrbit&&!d.host.state.enteringOrbit)
  await assert.rejects(d.send(['pilot','stick',2,0]),{status:400})
})
