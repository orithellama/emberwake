import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {storesAt,specialty,quoteSpecial,buySpecial,quoteSale,sellStack,appraisal,storePrompt} from '../public/stores.js'
import {adjustStack,knownStack,stacks,capacity} from '../public/pack.js'
import {gearCount,gearInfo,nightWeapons} from '../public/gear.js'
import {nearestSite,quoteTrade} from '../public/realms.js'

function town(){
  const g=new Game(newGame(413))
  g.jump(...g.goals.city)
  g.s.bag.coin=10000
  return g
}

test('nearby cities and villages carry different equipment and stock lasts through reload until midnight',()=>{
  const g=town(),s=g.s
  assert.ok(storesAt(g).includes('smith'))
  assert.ok(storesAt(g).includes('weapons'))
  assert.equal(storesAt(g).includes('archery'),false)
  const first=specialty(g,'weapons')[0]
  const order=quoteSpecial(g,'weapons',first.art,first.stock)
  assert.equal(order.max,first.stock)
  const start=structuredClone(s)
  assert.ok(buySpecial(g,'weapons',first.art,first.stock,order.total-1))
  assert.ok(buySpecial(g,'smith',first.art,first.stock,order.total))
  assert.deepEqual(s,start)
  assert.equal(buySpecial(g,'weapons',first.art,first.stock,order.total),'')
  assert.equal(s.bag.coin,10000-order.total)
  assert.equal(stacks(s).find(o=>o.id===first.art).count,first.stock)
  const next=new Game(structuredClone(s))
  assert.equal(specialty(next,'weapons')[0].stock,0)
  assert.ok(buySpecial(next,'weapons',first.art,1,first.unit))
  next.s.minutes+=1440
  assert.equal(specialty(next,'weapons')[0].stock,first.stock)
  next.jump(...next.goals.village)
  assert.ok(storesAt(next).includes('archery'))
  assert.equal(specialty(next,'weapons').length,0)
  const bows=specialty(next,'archery')
  assert.ok(bows.some(o=>gearInfo(Number(o.art.slice(5))).slot==='crossbow'))
  assert.match(storePrompt(next,next.zone.objects.find(o=>o.kind==='market')),/General store/)
})

test('a dealer buys all stack families, only takes spare gear and cannot sell a banked item',()=>{
  const g=town(),s=g.s
  const id=nightWeapons[0].id
  const keys=['gear:'+id,'metal:3','fish:1','meal:1','raw1flower','sunamber','roseberry','starheart','parts','potion','seaglass']
  for(const key of keys)assert.ok(adjustStack(s,key,2),key)
  s.armory.equipped.staff=id
  s.pack.locker['gear:'+id]=3
  for(const {id,count} of stacks(s)){
    // Test eligibility independently of the merchant's daily budget.
    s.minutes+=1440
    const before=s.bag.coin
    assert.ok(appraisal(id)>0,id)
    const q=quoteSale(s,id,count)
    assert.equal(q.error,'',id)
    assert.equal(sellStack(g,id,count,q.total),'')
    assert.equal(s.bag.coin,before+q.total)
  }
  assert.deepEqual(stacks(s),[])
  assert.equal(s.armory.owned.find(o=>o.id===id).count,1)
  assert.equal(s.armory.equipped.staff,id)
  assert.equal(s.pack.locker['gear:'+id],3)
  assert.ok(sellStack(g,'gear:'+id,1,appraisal('gear:'+id)))
})

test('full storehouses accept overflow without overfilling, and invalid or stale quotes spend nothing',()=>{
  const g=town(),s=g.s,p=nearestSite(s)
  p.stock.wood=94
  s.bag.wood=200
  const before=structuredClone(s)
  for(const id of ['__proto__','coin','gear:'+gearCount,'fish:-1','meal:99','metal:01','sentinel']){
    assert.equal(knownStack(s,id),false)
    assert.equal(adjustStack(s,id,1),false)
    assert.ok(sellStack(g,id,1,1))
  }
  for(const n of [-1,Infinity,NaN,0,1.1,201])assert.ok(sellStack(g,'wood',n,1))
  const q=quoteSale(s,'wood',200)
  assert.equal(q.total,quoteTrade(s,'wood',false,2).total+198)
  assert.ok(sellStack(g,'wood',200,q.total-1))
  assert.deepEqual(s,before)
  assert.equal(sellStack(g,'wood',200,q.total),'')
  assert.equal(p.stock.wood,96)
  assert.equal(s.bag.wood,0)
  s.bag.coin=1e9
  assert.equal(quoteSale(s,'potion').max,0)
})

test('full backpacks do not lose money or stock on a failed shop purchase',()=>{
  const g=town(),s=g.s
  const first=specialty(g,'smith')[0]
  const free=capacity(s)-stacks(s).length
  for(let id=0;id<free;id++)s.armory.owned.push({id,count:1})
  const before=structuredClone(s)
  assert.match(buySpecial(g,'smith',first.art,1,first.unit),/Backpack full/)
  assert.deepEqual(s,before)
})
