import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {ml_dsa65 as ml} from '@noble/post-quantum/ml-dsa.js'
import {createParty,statement,fingerprint} from '../party.js'

const origin='https://game.example',invite='test-only-credential',seed=821
const pos={x:1,y:2,i:0,j:0,r:0,inside:'',dir:1,style:'sword'}
function server(){
  let time=0
  const party=createParty({ml,invite,origin,seed,now:()=>time})
  async function send(data,token='',status=200,headers={}){
    const req=Readable.from([Buffer.from(JSON.stringify(data))])
    req.method='POST'
    req.socket={remoteAddress:'127.0.0.1'}
    req.headers={origin,host:'game.example','content-type':'application/json',authorization:'Bearer '+token,...headers}
    let code,result
    await party(req,{setHeader(){},writeHead(c){code=c},end(s){result=JSON.parse(s)}})
    assert.equal(code,status,data.op+' '+result.error)
    return result
  }
  async function join(name){
    const keys=ml.keygen()
    const {id,nonce}=await send({op:'challenge',invite,name,publicKey:Buffer.from(keys.publicKey).toString('base64')})
    assert.equal(id,fingerprint(keys.publicKey))
    const signature=Buffer.from(ml.sign(statement(origin,id,name,nonce),keys.secretKey)).toString('base64')
    const login={op:'login',nonce,signature}
    const user=await send(login)
    assert.equal(user.seed,seed)
    assert.equal(user.name,name)
    const call=(data,status)=>send(data,user.token,status)
    return {...user,login,call,sync:(point=pos,ack=[])=>call({op:'sync',pos:point,ack})}
  }
  return {send,join,advance:ms=>time+=ms}
}
test('server accepts only same-origin JSON, valid invites and one-time logins with live sessions',async()=>{
  const {join,send,advance}=server()
  await send({op:'challenge',invite:'incorrect'},'',403)
  await send({op:'sync'},'',403,{origin:'https://other.example'})
  await send({op:'sync'},'',403,{host:'other.example'})
  await send({op:'sync'},'',415,{'content-type':'text/plain'})
  await send({op:'sync',text:'a'.repeat(8200)},'',413)
  const a=await join('Moth')
  await send(a.login,'',403)
  await a.call({op:'sync',pos:{...pos,r:8}},400)
  await a.sync({...pos,frontier:15})
  await a.call({op:'sync',pos:{...pos,frontier:16}},400)
  await a.call({op:'sync',pos:{...pos,style:'ignore'}},400)
  assert.deepEqual((await a.sync()).players,[])
  advance(61000)
  await a.call({op:'sync',pos},401)
})
test('chat needs mutual friendship, messages acknowledge once and blocks hide both players',async()=>{
  const {join}=server(),a=await join('Nell'),b=await join('Oona')
  const ask=(op,code=200,text)=>a.call({op,to:b.id,text},code)
  await ask('message',403,'hello')
  await ask('accept',403)
  await ask('request')
  assert.ok((await b.sync()).players[0].incoming)
  await b.call({op:'accept',to:a.id})
  assert.ok((await a.sync()).players[0].friend)
  await ask('message',400,'a'.repeat(241))
  await ask('message',200,'<button> · hello')
  const {events}=await b.sync()
  assert.equal(events.at(-1).text,'<button> · hello')
  assert.deepEqual((await b.sync(pos,events.map(e=>e.id))).events,[])
  await ask('block')
  assert.deepEqual((await b.sync()).players,[])
  assert.deepEqual((await a.sync()).players,[])
  await ask('message',403,'hello')
  await ask('unblock')
  assert.equal((await b.sync()).players[0].friend,false)
})
test('a pulse requires proximity in the same place and respects the cooldown',async()=>{
  const {join}=server(),a=await join('West'),b=await join('East')
  await a.call({op:'request',to:b.id})
  await b.call({op:'accept',to:a.id})
  await a.sync()
  const pulse=status=>a.call({op:'pulse',to:b.id},status)
  await b.sync({...pos,frontier:0})
  await pulse(409)
  await b.sync({...pos,inside:'cabin'})
  await pulse(409)
  await b.sync({...pos,x:200})
  await pulse(409)
  await b.sync()
  await pulse(200)
  await pulse(429)
  for(const pilot of [a,b])assert.equal((await pilot.sync()).events.filter(e=>e.kind==='pulse').length,1)
  await b.call({op:'leave'})
  await pulse(403)
})
