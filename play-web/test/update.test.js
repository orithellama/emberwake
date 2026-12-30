import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {setImmediate as nextTurn} from 'node:timers/promises'
import {worldUpdate} from '../online/update.js'
import {release} from '../online/release.js'

const key=randomBytes(32).toString('hex')
const headers=()=>({authorization:'Bearer '+key,'x-update-id':randomUUID()})
function fixture(t,opts={}){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:7000})
  const phases=[]
  const update=worldUpdate({key,notify:s=>phases.push(s.phase),drain:assert.fail,...opts})
  t.after(()=>update.stop())
  return {...update,phases,tick:n=>t.mock.timers.tick(n)}
}

test('only a release operator can schedule, cancel or claim an update',t=>{
  const u=fixture(t)
  for(const h of [{},{...headers(),origin:'https://emberwake.world'},{...headers(),authorization:'Bearer '+'0'.repeat(64)}])
    assert.throws(()=>u.control('start',h),{status:403})
  assert.throws(()=>u.control('start',{...headers(),'x-update-id':'invalid'}),{status:400})
  const job=headers(),first=u.control('start',job)
  assert.equal(first.shutdownAt-first.now,600000)
  assert.equal(first.readyAt-first.shutdownAt,300000)
  assert.equal(u.blocked(),false)
  u.tick(30000)
  assert.equal(u.control('start',job).shutdownAt,first.shutdownAt)
  assert.throws(()=>u.control('start',headers()),{status:409})
  assert.throws(()=>u.control('check',headers()),{status:409})
  u.control('cancel',headers())
  assert.throws(()=>u.control('check',job),{status:409})
  u.tick(600000)
  assert.deepEqual(u.phases,['countdown','online'])
  assert.equal(u.status().shutdownAt,null)
})

test('an interrupted release abandons its warning without disconnecting players',t=>{
  const u=fixture(t)
  u.control('start',headers())
  u.tick(90001)
  assert.equal(u.status().phase,'online')
  assert.equal(u.blocked(),false)
  assert.equal(u.status().readyAt,null)
})

test('the release waits for every save and retries without trusting its estimated completion time',async t=>{
  let attempts=0
  const held=Promise.withResolvers()
  const u=fixture(t,{warning:8000,drain:async()=>{
    if(!attempts++)throw Error('Test write error')
    return held.promise
  }})
  const job=headers()
  u.control('start',job)
  u.tick(8000)
  assert.ok(u.blocked())
  await nextTurn()
  assert.equal(u.control('check',job).phase,'delayed')
  assert.throws(()=>u.control('cancel',job),{status:409})
  u.tick(300001)
  await nextTurn()
  assert.equal(attempts,2)
  assert.equal(u.status().phase,'delayed')
  held.resolve()
  await nextTurn()
  assert.equal(u.control('check',job).phase,'maintenance')
  assert.deepEqual(u.phases,['countdown','saving','delayed','maintenance'])
  assert.ok(u.blocked())
})

test('the Fly hook follows the same release across network interruptions and requires explicit confirmation',async()=>{
  const phases=['countdown',503,'saving','delayed','maintenance']
  let id
  const calls=[]
  const options={origin:'https://emberwake.world',key,wait:async()=>{},request:async(url,opts)=>{
    assert.equal(opts.redirect,'error')
    assert.equal(opts.method,'POST')
    id??=opts.headers['x-update-id']
    assert.equal(opts.headers['x-update-id'],id)
    calls.push(new URL(url).pathname)
    const phase=phases.shift()
    return phase===503?new Response('',{status:503}):Response.json({phase,now:1,shutdownAt:600001})
  }}
  await release(options)
  assert.deepEqual(calls,['/api/update/start',...Array(4).fill('/api/update/check')])
  await assert.rejects(release({...options,request:async()=>Response.json({phase:'online'})}),/Unconfirmed/)
  await assert.rejects(release({...options,request:async()=>new Response('',{status:409})}),/refused/)
  await assert.rejects(release({...options,origin:'http://emberwake.world'}),/origin/)
})
