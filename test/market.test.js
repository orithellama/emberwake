import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,newGame } from '../public/game.js'
import { goods,nearestSite,price,quoteTrade,trade } from '../public/realms.js'

function setup(){
  const game=new Game(newGame(413))
  const {s}=game,site=nearestSite(s)
  s.bag.coin=5000
  for(const key in goods){
    site.stock[key]=32
    s.bag[key]=40
  }
  s.professions.diplomacy=46
  const events=[]
  game.emit=(...args)=>events.push(args)
  return {game,s,site,events}
}

test('a bulk order matches single trades through price and rank changes, with one receipt',()=>{
  const {game,s,site,events}=setup()
  const single=setup().game
  for(const key in goods){
    for(const buy of [true,false]){
      const before=structuredClone(s)
      const quote=quoteTrade(s,key,buy,25)
      assert.equal(quote.error,'')
      assert.deepEqual(s,before)
      let total=0
      for(let i=0;i<25;i++){
        total+=price(single.s,key)[buy?'buy':'sell']
        assert.equal(trade(single,key,buy),'')
      }
      assert.equal(quote.total,total)
      events.length=0
      assert.equal(trade(game,key,buy,25,total),'')
      assert.deepEqual(events,[['sound','loot'],['save']])
      assert.deepEqual(s,single.s)
    }
    assert.equal(s.bag[key],40)
    assert.equal(site.stock[key],32)
  }
  assert.ok(s.bag.coin<5000)
  assert.equal(s.professions.diplomacy,46+100*Object.keys(goods).length)
})

test('Max respects rising costs, held items, stock and receiving capacity',()=>{
  const {game,s,site}=setup()
  const {total,max}=quoteTrade(s,'crystal',true,20)
  assert.equal(max,32)
  assert.ok(total>20*price(s,'crystal').buy)
  s.bag.coin=total-1
  const short=quoteTrade(s,'crystal',true,20)
  assert.equal(short.max,19)
  assert.equal(short.total,total)
  assert.equal(trade(game,'crystal',true,20),short.error)
  s.bag.coin=total
  assert.equal(quoteTrade(s,'crystal',true).max,20)
  assert.equal(trade(game,'crystal',true,20,total),'')
  assert.equal(s.bag.coin,0)
  assert.equal(quoteTrade(s,'crystal',false).max,60)
  site.stock.crystal=94
  assert.equal(quoteTrade(s,'crystal',false).max,2)
  assert.equal(trade(game,'crystal',false,2),'')
  assert.equal(trade(game,'crystal',false),'Storehouse full.')
  site.stock.crystal=0
  assert.equal(trade(game,'crystal',true),'Sold out.')
  s.bag.coin=1e9
  assert.equal(quoteTrade(s,'crystal',false).max,0)
  s.bag.crystal=1e9-1
  site.stock.crystal=10
  assert.equal(quoteTrade(s,'crystal',true).max,1)
})

test('invalid, stale or unaffordable orders never partly fill or grant XP',()=>{
  const {game,s,site,events}=setup()
  const {total}=quoteTrade(s,'ore',true,8)
  site.stock.ore=8
  s.bag.ore=2
  const before=structuredClone(s)
  assert.match(trade(game,'ore',true,8,total),/Price changed/)
  for(const qty of [NaN,Infinity,-1,0,1.5,'1',null,9,1e9]){
    assert.ok(trade(game,'ore',true,qty))
    assert.ok(trade(game,'ore',false,qty))
  }
  assert.ok(trade(game,'ore',false,3))
  assert.ok(trade(game,'coin',false))
  assert.ok(trade(game,'__proto__',true))
  assert.ok(trade(game,'ore','false'))
  assert.deepEqual(s,before)
  site.health=0
  assert.equal(quoteTrade(s,'ore',true).max,0)
  assert.equal(trade(game,'ore',true),'Market closed.')
  assert.deepEqual(events,[])
})
