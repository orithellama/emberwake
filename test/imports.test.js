import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {cargo,localCargo} from '../public/cargo.js'
import {quoteCargo,tradeCargo} from '../public/imports.js'
import {nearestSite} from '../public/realms.js'
import {stacks,packFull} from '../public/pack.js'

function merchant(){
  const game=new Game(newGame(413))
  game.s.bag.coin=500
  return game
}
function visit(s,index){
  if(index<4){
    delete s.frontier
    s.r=index
  }else s.frontier=index-4
}

test('every world has one native export, a specialty buyer and profitable off-world sales',()=>{
  const {s}=merchant(),items=Object.values(cargo)
  assert.equal(items.length,19)
  for(const home of items){
    visit(s,home.index)
    assert.equal(localCargo(s),home)
    let orders=0
    for(const item of items){
      const buy=quoteCargo(s,item.id,true),sell=quoteCargo(s,item.id,false)
      if(item===home){
        assert.equal(buy.max,4)
        assert.ok(sell.unit<buy.unit)
      }else{
        assert.equal(buy.max,0)
        assert.ok(sell.unit>item.base)
        if(sell.premium){
          orders++
          assert.equal(sell.buyer,home.origin)
          assert.equal(sell.unit,sell.peak)
        }else assert.ok(sell.unit<sell.peak)
      }
    }
    assert.equal(orders,1)
  }
})

test('a world shares one daily supply across stalls, saves, and trips to a different planet',()=>{
  const g=merchant(),id='sunamber'
  const before=structuredClone(g.s)
  assert.equal(quoteCargo(g.s,id,true,4).total,16)
  assert.deepEqual(g.s,before)
  assert.equal(tradeCargo(g,id,true,4,16),'')
  assert.equal(g.s.bag.coin,484)
  assert.equal(g.s.bag[id],4)
  g.jump(...g.goals.city)
  assert.equal(quoteCargo(g.s,id,true).stock,0)
  assert.equal(tradeCargo(g,id,false,1),'')
  assert.equal(quoteCargo(g.s,id,true).stock,0)
  const saved=new Game(JSON.parse(JSON.stringify(g.s)))
  visit(saved.s,1)
  assert.ok(tradeCargo(saved,id,true))
  assert.equal(tradeCargo(saved,id,false,3),'')
  assert.ok(saved.s.bag.coin>500)
  visit(saved.s,0)
  assert.equal(quoteCargo(saved.s,id,true).stock,0)
  saved.s.minutes+=1440
  assert.equal(quoteCargo(saved.s,id,true).stock,4)
})

test('separate daily per-item limits and a combined import cap prevent unlimited sales',()=>{
  const g=merchant(),{s}=g
  Object.assign(s.bag,{eclipsestone:10,warmica:10,reefpearl:10})
  assert.equal(tradeCargo(g,'eclipsestone',false,5),'')
  assert.ok(tradeCargo(g,'eclipsestone',false))
  assert.equal(tradeCargo(g,'warmica',false,3),'')
  assert.equal(quoteCargo(s,'reefpearl',false).max,0)
  assert.ok(tradeCargo(g,'reefpearl',false))
  visit(s,4)
  assert.ok(quoteCargo(s,'warmica',false).max>0)
  visit(s,0)
  assert.equal(quoteCargo(s,'warmica',false).max,0)
  s.minutes+=1440
  assert.equal(quoteCargo(s,'reefpearl',false).max,3)
})

test('rejected cargo orders cannot consume inventory, crowns, or the daily quota',()=>{
  const g=merchant(),{s}=g,id='sunamber'
  const before=structuredClone(s)
  for(const qty of [0,-1,1.1,NaN,Infinity,'1',5])assert.ok(tradeCargo(g,id,true,qty))
  for(const fake of ['__proto__','constructor','coin',null,[]])assert.ok(tradeCargo(g,fake,true))
  assert.ok(tradeCargo(g,id,'sell'))
  assert.ok(tradeCargo(g,id,true,1,10))
  assert.ok(tradeCargo(g,id,false))
  assert.deepEqual(s,before)
  const free=28-stacks(s).length
  for(let i=0;i<free;i++)s.armory.owned.push({id:i,count:1})
  assert.equal(tradeCargo(g,id,true),packFull)
  s.armory.owned.pop()
  s.bag.coin=0
  assert.ok(tradeCargo(g,id,true))
  s.bag.coin=1e9;s.bag[id]=1
  assert.ok(tradeCargo(g,id,false))
  nearestSite(s).health=0
  assert.equal(tradeCargo(g,id,true),'Market closed.')
  assert.equal(s.freight,undefined)
})
