import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { ml_dsa65 as ml } from '@noble/post-quantum/ml-dsa.js'
import { createParty, statement } from '../party.js'

test('frontier uses verified party identity and separates pilots from campaign positions',async()=>{
  const origin='https://game.example',invite='test-only-credential'
  const host=createParty({ml,invite,origin})
  async function send(data,token='',status=200){
    const req=Readable.from([Buffer.from(JSON.stringify(data))])
    req.method='POST'
    req.socket={remoteAddress:'127.0.0.1'}
    req.headers={origin,host:'game.example','content-type':'application/json',authorization:'Bearer '+token}
    let code,result
    await host(req,{setHeader(){},writeHead(c){code=c},end(s){result=JSON.parse(s)}})
    assert.equal(code,status,result.error)
    return result
  }
  async function join(name){
    const keys=ml.keygen()
    const {id,nonce}=await send({op:'challenge',invite,name,publicKey:Buffer.from(keys.publicKey).toString('base64')})
    const signature=Buffer.from(ml.sign(statement(origin,id,name,nonce),keys.secretKey)).toString('base64')
    return send({op:'login',nonce,signature})
  }
  const pos={x:1,y:2,i:0,j:0,r:0,inside:'',dir:1,style:'sword'}
  const a=await join('Kite'),b=await join('Pike')
  const sync={op:'sync',pos},front={op:'frontier'}
  await send(front,'',401)
  await send(sync,a.token)
  const reply=await send({...front,id:b.id,command:{kind:'found',name:'First Light',sequence:1}},a.token)
  assert.equal(reply.id,a.id)
  assert.equal(reply.guilds[0].leader,a.id)
  const neighbor=await send(front,b.token)
  assert.equal(neighbor.me.guild,null)
  assert.equal(neighbor.players.length,2)
  const other=(await send(sync,b.token)).players[0]
  assert.equal(other.shared,true)
  assert.equal(other.pos,null)
  await send({...front,exit:true},a.token)
  assert.equal((await send(front,b.token)).players.length,1)
  assert.equal((await send(sync,b.token)).players[0].pos.x,1)
  await send({op:'leave'},a.token)
  await send(front,a.token,401)
})
