import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,Game} from '../public/game.js'
import {book,quote,submit,collect,connected,listings} from '../public/starwire.js'
import {surveys} from '../public/starfields.js'
import {stacks,capacity} from '../public/pack.js'

test('each world has a local exchange with its own catalog and valid account',()=>{
  const catalogs=new Set()
  for(let i=0;i<4+surveys.length;i++){
    const g=new Game(Object.assign(newGame(12),i<4?{r:i}:{frontier:i-4,r:surveys[i-4].palette}))
    const s=g.s,b=book(s)
    assert.ok(connected(g))
    const ids=listings(s)
    catalogs.add(ids[0])
    for(const id of ids){
      assert.ok(g.itemName(id))
      const {price}=quote(s,b,id,'buy')
      assert.ok(price>quote(s,b,id,'sell').price)
      s.bag.coin=500
      assert.equal(submit(g,id,'buy',1,price),'')
      assert.equal(collect(g,b.orders[0]),'')
      assert.ok(stacks(s).find(o=>o.id===id))
    }
  }
  assert.equal(catalogs.size,4+surveys.length)
})
test('buy limits reserve funds, fill partially and refund both excess and unfilled bids once',()=>{
  const g=new Game(newGame(21)),s=g.s,b=book(s),{price,depth}=quote(s,b,'wood','buy')
  const wood=s.bag.wood
  s.bag.coin=1000
  const qty=depth+2
  assert.equal(submit(g,'wood','buy',qty,price+1),'')
  assert.equal(s.bag.coin,1000-qty*(price+1))
  assert.equal(b.orders[0].left,2)
  assert.equal(quote(s,b,'wood','buy').depth,0)
  const reloaded=new Game(structuredClone(s)),account=book(reloaded.s)
  const t=account.orders[0]
  assert.equal(collect(reloaded,t),'')
  assert.ok(collect(reloaded,t))
  assert.equal(reloaded.s.bag.wood,wood+depth)
  assert.equal(reloaded.s.bag.coin,1000-depth*price)
  assert.equal(account.history.length,1)
  assert.equal(quote(reloaded.s,account,'wood','buy').depth,0)
})
test('resting orders fill as time passes, expire and never cross a planet boundary',()=>{
  const g=new Game(newGame(32)),s=g.s,b=book(s)
  s.bag.ore=15
  assert.equal(submit(g,'ore','sell',12,1),'')
  assert.equal(submit(g,'ore','sell',3,999),'')
  assert.equal(s.bag.ore,0)
  const coins=s.bag.coin
  s.r=1
  assert.equal(book(s).orders.length,0)
  assert.ok(collect(g,b.orders[0]))
  s.minutes+=14400
  s.r=0
  const [filled,stale]=book(s).orders
  assert.equal(filled.left,0)
  assert.equal(stale.left,3)
  assert.equal(collect(g,filled),'')
  assert.equal(collect(g,stale),'')
  assert.equal(s.bag.ore,3)
  assert.equal(s.bag.coin,coins+filled.total)
})
test('invalid and remote trades fail, receipts survive a full pack',()=>{
  const g=new Game(newGame(123)),s=g.s,b=book(s)
  s.bag.coin=1000
  for(const args of [['gear:99999999','buy',1,1],['wood','sell',-1,1],['wood','buy',.5,1],['coin','sell',1,2],['wood','buy',1,NaN],['wood','buy',10,500]]){
    assert.ok(submit(g,...args))
  }
  assert.equal(s.bag.coin,1000)
  s.inside='cave'
  assert.ok(submit(g,'wood','buy',1,100))
  s.inside=''
  const weapon=listings(s).at(-1)
  assert.equal(submit(g,weapon,'buy',1,quote(s,b,weapon,'buy').price),'')
  for(const k in s.bag){
    if(stacks(s).length===capacity(s))break
    if(k!=='coin')s.bag[k]=2
  }
  assert.equal(stacks(s).length,capacity(s))
  assert.match(collect(g,b.orders[0]),/full/)
  assert.equal(b.orders.length,1)
  s.bag.wood=0
  assert.equal(collect(g,b.orders[0]),'')
  assert.ok(stacks(s).find(o=>o.id===weapon))
})
