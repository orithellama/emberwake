import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {shipment,roadShipment,useTradeRoutes} from '../public/caravan.js'

// The 15:00 departure on World 1 crosses several river bands.
function departure(){
  const s=new Game({...newGame(413),minutes:900}).s
  const sites=s.realms[s.r].sites
  return {s,from:sites[6%sites.length],to:sites[7%sites.length]}
}

function sharedCache(t){
  const cache=new Map()
  useTradeRoutes(cache)
  t.after(()=>useTradeRoutes(undefined))
  return cache
}

test('a simultaneous caravan departure shares only immutable road geometry',t=>{
  const solo=departure()
  const baseline=shipment(solo.s,solo.from,solo.to,.25)
  const cache=sharedCache(t)
  const a=departure(),b=departure()
  const first=shipment(a.s,a.from,a.to,.25)
  const second=shipment(b.s,b.from,b.to,.75)
  assert.deepEqual(first,baseline)
  assert.equal(cache.size,1)
  assert.deepEqual(Object.keys(cache.values().next().value).sort(),['length','nodes'])
  assert.equal(second.route.nodes,first.route.nodes)
  assert.ok(Object.isFrozen(first.route.nodes))
  assert.ok(first.route.nodes.every(Object.isFrozen))
  assert.notEqual(second.d,first.d)
  assert.equal(second.route.from,b.from)
  assert.equal(second.route.to,b.to)
  second.route.from.stock.wood++
  assert.notEqual(first.route.from.stock.wood,second.route.from.stock.wood)
  assert.equal(shipment(a.s,a.from,a.to,.9).route,first.route)
})

test('town road geometry is scoped to the seed, realm and both endpoints',t=>{
  const cache=sharedCache(t)
  const {s,from,to}=departure()
  const other=s.realms[s.r].sites[1]
  const path=(world,a,b)=>shipment(world,a,b,.5).route.nodes
  const paths=[path(s,from,to),path({...s,seed:414},from,to),path({...s,r:1},from,to),
    path(s,from,other),path(s,other,to)]
  assert.equal(new Set(paths).size,5)
  assert.equal(cache.size,5)
  assert.equal(path(s,from,to),paths[0])
})

test('a private loading bay bypasses town road sharing and moves with its plot',t=>{
  const cache=sharedCache(t)
  const {s,from,to}=departure()
  const home={i:from.i,j:from.j,plots:[{x:0,y:0}]}
  const first=roadShipment(s,home,to,0)
  home.plots[0].x+=35
  const moved=roadShipment(s,home,to,0)
  assert.equal(moved.x-first.x,35)
  assert.notEqual(first.route.nodes,moved.route.nodes)
  assert.equal(cache.size,0)
})
