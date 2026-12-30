import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {browserSessions} from '../online/sessions.js'
import {devicePairs} from '../online/device-pair.js'

const rejected=promise=>assert.rejects(promise,error=>Number.isInteger(error.status))
function browser(){
  return {headers:{},setHeader(key,value){
    if(key.toLowerCase()==='set-cookie')this.headers.cookie=value.split(';')[0]
  }}
}

async function setup(t){
  let clock=Date.now(),sessions,pair
  const rows=new Map(),revoked=new Set()
  const logins={
    async create({key,credentials,end}){rows.set(key,structuredClone({credentials,end}))},
    async read(key){return structuredClone(rows.get(key))},
    async rotate(entry){if(!rows.has(entry.key))return false;await this.create(entry);return true},
    async delete(key){rows.delete(key)},
    async cleanup(){}
  }
  const auth={
    async confirm(id){return {id,access:id,refresh:'refresh-'+id,until:Date.now()+3600000}},
    async verify(token){return revoked.has(token)?null:token},
    async logout(token){revoked.add(token)}
  }
  const store={logins,async lobbyPilot(user){return {name:user==='owner'?'Pilot':'Other'}}}
  function restart(){
    sessions?.close()
    sessions=browserSessions(auth,logins)
    pair=devicePairs({sessions,store,now:()=>clock})
  }
  restart()
  t.after(()=>sessions.close())
  const owner=browser(),guest=browser(),other=browser()
  await sessions.login(owner,owner,'owner')
  await sessions.login(other,other,'other')
  const call=(device,action,fields)=>pair(device,device,{action,...fields})
  async function approve(){
    const {ticket}=await call(owner,'start')
    const {claim,code}=await call(guest,'claim',{ticket})
    await call(owner,'approve',{ticket,code})
    return {ticket,claim}
  }
  return {owner,guest,other,call,approve,restart,expire(){clock+=120001},
    user:(device,ws)=>sessions.user(device,ws),logout:device=>sessions.logout(device,device)}
}

test('pairing needs owner approval and issues a distinct cookie exactly once',async t=>{
  const {owner,guest,call,user,logout}=await setup(t)
  const {ticket,expiresIn}=await call(owner,'start')
  assert.equal(expiresIn,120000)
  assert.equal((await call(owner,'watch',{ticket})).state,'waiting')
  const {claim,code,name}=await call(guest,'claim',{ticket})
  assert.match(code,/^\d{4}$/)
  assert.equal(name,'Pilot')
  assert.equal((await call(owner,'watch',{ticket})).state,'claimed')
  assert.equal((await call(guest,'watch',{ticket,claim})).state,'claimed')
  await rejected(call(guest,'finish',{ticket,claim}))
  assert.equal((await call(owner,'approve',{ticket,code})).ok,true)
  assert.equal((await call(guest,'watch',{ticket,claim})).state,'approved')
  const devices=[guest,browser()]
  const replies=await Promise.allSettled(devices.map(d=>call(d,'finish',{ticket,claim})))
  assert.equal(replies.filter(r=>r.status==='fulfilled').length,1)
  const child=devices[replies.findIndex(r=>r.status==='fulfilled')]
  assert.ok(child.headers.cookie)
  assert.notEqual(child.headers.cookie,owner.headers.cookie)
  assert.equal(await user(child),'owner')
  await rejected(call(browser(),'finish',{ticket,claim}))
  await rejected(call(child,'start'))
  await logout(child)
  assert.equal(await user(owner),'owner')
})

test('tickets reject the wrong owner, code or claim and stop working after cancellation or expiry',async t=>{
  const {owner,guest,other,call,approve,expire}=await setup(t)
  await rejected(call(guest,'start'))
  const {ticket}=await call(owner,'start')
  const {code}=await call(guest,'claim',{ticket})
  await rejected(call(other,'watch',{ticket}))
  await rejected(call(other,'approve',{ticket,code}))
  await rejected(call(owner,'approve',{ticket,code:code==='0000'?'0001':'0000'}))
  const approved=await approve()
  const wrong={...approved,claim:(approved.claim[0]==='A'?'B':'A')+approved.claim.slice(1)}
  await rejected(call(guest,'watch',wrong))
  await rejected(call(guest,'finish',wrong))
  await call(owner,'cancel',{ticket:approved.ticket})
  await rejected(call(guest,'finish',approved))
  const late=await approve()
  expire()
  await rejected(call(guest,'finish',late))
  await rejected(call(owner,'watch',{ticket:late.ticket}))
})

test('restart restores linked sessions only, and source logout disconnects an active child',async t=>{
  const {owner,guest,call,approve,restart,user,logout}=await setup(t)
  await call(guest,'finish',await approve())
  const pending=await call(owner,'start')
  restart()
  await rejected(call(browser(),'claim',{ticket:pending.ticket}))
  const socket=Object.assign(new EventEmitter(),{readyState:1,close(){this.readyState=3;this.emit('close')}})
  assert.equal(await user(guest,socket),'owner')
  await rejected(call(guest,'start'))
  await logout(owner)
  assert.equal(socket.readyState,3)
  await rejected(user(guest))
  restart()
  await rejected(user(guest))
})
