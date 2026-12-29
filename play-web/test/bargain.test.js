import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {adjustStack} from '../public/pack.js'
import {askFor,negotiatedSale,pitches} from '../public/bargain.js'
import {quoteSale,sellStack,shopFunds,shopKey} from '../public/stores.js'
import {skillThreshold} from '../public/progression.js'

const id='gear:0',store='general'
function setup(){
  const game=new Game(newGame(413)),s=game.s
  game.jump(...game.goals.city)
  assert.ok(adjustStack(s,id,3))
  const q=quoteSale(s,id)
  assert.equal(q.total,5)
  const offer=(ask,reason)=>askFor(s,store,id,1,q,ask,reason)
  const reply=(ask,reason)=>negotiatedSale(game,store,id,1,q,offer(ask,reason))
  return {game,s,q,offer,reply}
}
test('the same sword can earn a counter, an agreement or a refusal without spending anything',()=>{
  const {s,reply}=setup(),start=structuredClone(s)
  const counter=reply(7,'resale')
  assert.equal(counter.total,6)
  assert.equal(counter.counter,true)
  assert.equal(reply(7,'quality').total,7)
  assert.equal(reply(7,'quality').counter,false)
  assert.ok(reply(1000,'quality').error)
  assert.deepEqual(s,start)
})
test('the buyer rejects invalid asks, unearned arguments and switched quantities',()=>{
  const {game,s,offer,reply,q}=setup()
  const start=structuredClone(s)
  for(const ask of [0,5,5.3,NaN,Infinity,'7',1e10])assert.ok(reply(ask,'quality').error)
  for(const pitch of ['broker','bulk','shortage','foo'])assert.ok(reply(7,pitch).error)
  assert.ok(sellStack(game,id,2,7,store,offer(7,'quality')))
  assert.deepEqual(s,start)
  s.professions.diplomacy=skillThreshold(60)
  assert.ok(!reply(8,'broker').error)
  assert.ok(pitches(s,id,3,q).find(p=>p.id==='bulk'))
})
test('an accepted offer is checked against the merchant’s remaining crowns again at checkout',()=>{
  const {game,s,offer,reply}=setup()
  s.shopOrders={day:Math.floor(s.minutes/1440),funds:{[shopKey(s,store)]:6}}
  const q=reply(7,'quality')
  assert.equal(q.total,6)
  assert.ok(sellStack(game,id,1,7,store,offer(7,'quality')))
  assert.equal(sellStack(game,id,1,6,store,offer(7,'quality')),'')
  assert.equal(shopFunds(s),0)
  assert.ok(quoteSale(s,id).error)
})
