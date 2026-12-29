import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {adjustStack} from '../public/pack.js'
import {nightWeapons} from '../public/gear.js'
import {xpCap} from '../public/progression.js'
import {askFor,negotiatedSale} from '../public/bargain.js'
import {nearestSite,quoteTrade,trade} from '../public/realms.js'
import {accepts,shopFunds,shopKey,quoteSale,sellStack,buySpecial,specialty,storesAt} from '../public/stores.js'

function town(){
  const game=new Game(newGame(413))
  game.jump(...game.goals.city)
  game.s.bag.coin=1000
  return game
}

test('specialists pay more for matching items but less than their retail price',()=>{
  const game=town(),{s}=game
  const {art,unit}=specialty(game,'weapons')[0]
  assert.ok(adjustStack(s,art,1))
  assert.equal(quoteSale(s,art).total,5)
  const q=quoteSale(s,art,1,'weapons')
  assert.equal(q.total,8)
  assert.ok(q.total<unit)
  assert.ok(accepts('archery','gear:'+nightWeapons.find(o=>o.slot==='bow').id))
  assert.ok(accepts('smith','raw2ore'))
  assert.ok(accepts('outfitter','cowhide'))
  assert.ok(accepts('magic','essence'))
  assert.ok(!accepts('weapons','cowhide'))
  assert.ok(!accepts('archery',art))
  assert.equal(quoteSale(s,art,1,'magic').max,0)
  const before=structuredClone(s),funds=shopFunds(s,'weapons')
  assert.ok(sellStack(game,art,1,5,'weapons'))
  assert.ok(sellStack(game,art,1,8,'magic'))
  assert.deepEqual(s,before)
  assert.equal(sellStack(game,art,1,q.total,'weapons'),'')
  assert.equal(shopFunds(s,'weapons'),funds-8)
  assert.equal(s.bag.coin,1008)
  assert.equal(buySpecial(game,'weapons',art,1,unit),'')
  assert.equal(shopFunds(s,'weapons'),funds-8+unit)
})

test('a depleted shop stays empty across travel and reload, then recovers at midnight',()=>{
  const game=town(),{s}=game
  nearestSite(s).stock.wood=96
  const key=shopKey(s),funds=shopFunds(s),smith=shopFunds(s,'smith')
  s.bag.wood=funds+10
  const before=structuredClone(s)
  const q=quoteSale(s,'wood',funds+1)
  assert.match(q.error,/Merchant/)
  assert.equal(q.max,funds)
  assert.ok(sellStack(game,'wood',funds+1,q.total))
  assert.deepEqual(s,before)
  assert.equal(sellStack(game,'wood',funds,funds),'')
  assert.equal(shopFunds(s),0)
  assert.equal(shopFunds(s,'smith'),smith)
  const loaded=new Game(JSON.parse(JSON.stringify(s))),v=loaded.s
  assert.equal(shopFunds(v),0)
  assert.equal(quoteTrade(v,'wood',false).max,0)
  assert.ok(trade(loaded,'wood',false))
  loaded.jump(...loaded.goals.village)
  assert.notEqual(shopKey(v),key)
  assert.ok(shopFunds(v)>0)
  loaded.jump(...loaded.goals.city)
  assert.equal(shopFunds(v),0)
  const buy=quoteTrade(v,'wood',true)
  assert.equal(trade(loaded,'wood',true,1,buy.total),'')
  assert.equal(shopFunds(v),buy.total)
  v.minutes=1440
  assert.ok(shopFunds(v)>buy.total)
  assert.equal(shopFunds(v),shopFunds(new Game(structuredClone(v)).s))
})

test('staple bulk quotes respect both balances, including specialist premiums',()=>{
  const game=town(),{s}=game,site=nearestSite(s)
  s.bag.ore=5000
  site.stock.ore=0
  const q=quoteSale(s,'ore',1,'smith')
  assert.ok(q.total>quoteSale(s,'ore').total)
  const max=quoteSale(s,'ore',q.max,'smith')
  assert.equal(max.error,'')
  assert.ok(max.total<=shopFunds(s,'smith'))
  assert.ok(quoteSale(s,'ore',max.max+1,'smith').error)
  s.bag.coin=1e9-q.total
  assert.equal(quoteSale(s,'ore',2,'smith').max,1)
  assert.ok(sellStack(game,'ore',2,q.total*2,'smith'))
  assert.equal(sellStack(game,'ore',1,q.total,'smith'),'')
  assert.equal(site.stock.ore,1)
  assert.equal(s.bag.coin,1e9)
})

test('buying specialty stock and reselling it at the highest bargain rate cannot turn a profit',()=>{
  const game=town(),{s}=game
  for(let r=0;r<4;r++){
    s.r=r
    for(const location of [game.goals.city,game.goals.village]){
      game.jump(...location)
      for(const store of storesAt(game)){
        for(const item of specialty(game,store)){
          assert.ok(adjustStack(s,item.art,1))
          const q=quoteSale(s,item.art,1,store)
          assert.equal(q.error,'')
          assert.ok(Math.round(q.total*1.69)<item.unit,item.label)
          assert.ok(adjustStack(s,item.art,-1))
        }
      }
    }
  }
})

test('negotiation verifies the shop, ask and final payment before awarding XP',()=>{
  const game=town(),{s}=game,shop='weapons'
  const {art}=specialty(game,shop)[0]
  assert.ok(adjustStack(s,art,1))
  const before=structuredClone(s),balance=shopFunds(s,shop)
  const q=quoteSale(s,art,1,shop)
  const deal=askFor(s,shop,art,1,q,q.total+1,'quality')
  assert.ok(sellStack(game,art,1,q.total,shop,deal))
  assert.ok(sellStack(game,art,1,deal.ask,shop,{...deal,shop:shopKey(s,'general')}))
  assert.ok(sellStack(game,art,1,deal.ask,shop,{...deal,day:deal.day+1}))
  assert.deepEqual(s,before)
  const offer=negotiatedSale(game,shop,art,1,q,deal)
  assert.equal(sellStack(game,art,1,deal.ask,shop,deal),'')
  assert.equal(s.bag.coin,before.bag.coin+offer.total)
  assert.equal(shopFunds(s,shop),balance-offer.total)
  assert.equal(s.professions.diplomacy,before.professions.diplomacy+2+offer.xp)
})

test('a negotiated staple sale cannot turn a profit when buying the stock back',()=>{
  const game=town(),{s}=game
  const site=nearestSite(s)
  site.health=35
  s.professions.diplomacy=xpCap
  s.bag.ore=300
  const shop='smith'
  for(const stock of [0,1,14,30,55,95]){
    site.stock.ore=stock
    const funds=shopFunds(s,shop),coins=s.bag.coin
    const q=quoteSale(s,'ore',1,shop)
    const deal=askFor(s,shop,'ore',1,q,Math.round(q.total*1.69),'broker')
    const pitch=negotiatedSale(game,shop,'ore',1,q,deal)
    const total=pitch.error?q.total:pitch.total
    assert.equal(sellStack(game,'ore',1,total,shop,pitch.error?undefined:deal),'')
    assert.equal(shopFunds(s,shop),funds-total)
    assert.equal(s.bag.coin,coins+total)
    const buy=quoteTrade(s,'ore',true)
    assert.ok(buy.total>total)
    assert.equal(trade(game,'ore',true,1,buy.total),'')
    assert.ok(s.bag.coin<coins)
    assert.equal(site.stock.ore,stock)
  }
})
