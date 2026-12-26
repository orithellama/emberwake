import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {localAddresses,phoneShare} from '../mobile.js'

const address='192.168.10.11'
const save={version:1,seed:413,level:4}
test('only private LAN adapters can be selected',()=>{
  const entry=address=>[{family:'IPv4',address,internal:false}]
  assert.deepEqual(localAddresses({lo:entry('127.0.0.1'),en0:entry(address),eth1:entry('172.21.8.2'),
    eth2:entry('172.32.0.1'),eth3:entry('198.51.100.1'),utun1:entry('10.0.0.12')}),[address,'172.21.8.2'])
})
test('only the local computer can share and each save can be redeemed just once before expiry',async()=>{
  let t=0
  const endpoint=phoneShare({port:4281,lan:true,addresses:()=>[address],now:()=>t})
  async function send(data,status=200,remote=false,origin){
    const req=Readable.from([Buffer.from(JSON.stringify(data))])
    const host=(remote?address:'127.0.0.1')+':4281'
    req.headers={origin:origin||'http://'+host,host,'content-type':'application/json'}
    req.socket={remoteAddress:remote?'192.168.10.2':'127.0.0.1'}
    req.method='POST'
    let result,code
    await endpoint(req,{setHeader(){},writeHead(c){code=c},end(s){result=JSON.parse(s)}})
    assert.equal(code,status)
    return result
  }
  const share={op:'share',save,address}
  await send(share,403,true)
  await send(share,403,false,'https://other.example')
  await send({...share,address:'0.0.0.0'},400)
  const copy=async()=>{
    const {url}=await send(share)
    assert.ok(url.startsWith('http://'+address+':4281/#voyage='))
    return {op:'claim',token:url.split('=')[1]}
  }
  const first=await copy()
  await send(first,410)
  assert.deepEqual((await send(first,200,true)).save,save)
  await send(first,410,true)
  const later=await copy()
  t+=300001
  await send(later,410,true)
  const last=await copy()
  await send({op:'stop'})
  await send(last,410,true)
})
