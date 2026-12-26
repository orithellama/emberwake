import test from 'node:test'
import assert from 'node:assert/strict'
import { initMoney, currencyNames, funds, spend, canPay, rates, earnMoney, exchange, signTrader, orderCrate, moneyPanel } from '../public/currency.js'

const ids = ['bloom','hellfire','halo','darkGold','darkMatter']
function state() {
  const s = {bag:{coin:1000},armory:{stock:Array(12).fill(0)}}
  initMoney(s)
  return s
}

test('older wallets keep Crowns and imported entries are bounded, unique and allowlisted', () => {
  const s = state()
  assert.equal(funds(s,'coin'),1000)
  assert.equal(funds(s,'bloom'),0)
  s.money = {coin:99,bloom:-1,hellfire:1/2,halo:'3',darkGold:1e11,darkMatter:4,boss:1}
  s.tradeSeals = ['halo','halo','constructor',7]
  initMoney(s)
  assert.deepEqual(s.money,{bloom:0,hellfire:0,halo:0,darkGold:0,darkMatter:4})
  assert.deepEqual(s.tradeSeals,['halo'])
  assert.equal(funds(s,'coin'),1000)
  assert.equal(Object.keys(currencyNames).length,6)
})

test('normal loot pays the correct mint and exceptional sources yield Dark Matter', () => {
  const s = state()
  for (let r=0;r<4;r++) {
    s.r = r
    for (const source of ['tree','ore','monster','chest','guardian','vault','moon']) assert.ok(earnMoney({s},source))
    assert.equal(funds(s,ids[r]),28)
  }
  assert.equal(funds(s,'darkMatter'),16)
  assert.equal(funds(s,'coin'),1000)
  assert.equal(earnMoney({s},'constructor'),'')
})

test('mixed costs debit atomically and reject missing, negative, fractional or extraneous amounts', () => {
  const s = state()
  s.money.bloom = 4
  const bill = {coin:15,bloom:3}
  assert.ok(canPay(s,bill))
  assert.ok(spend(s,bill))
  for (const cost of [bill, {}, {bloom:-1}, {bloom:.5}, {bloom:NaN}, {coin:1,constructor:1}, {coin:10,ore:1}]) {
    assert.equal(spend(s,cost),false)
  }
  assert.equal(s.bag.coin,985)
  assert.equal(s.money.bloom,1)
})

test('all round trips cost crowns with or without a seal, and signing cannot charge twice', () => {
  for (const id of ids) {
    const s = state()
    for (let attempt=0;attempt<2;attempt++) {
      const initial = funds(s,'coin'), quote = rates(s,id)
      assert.ok(quote.buy > quote.sell)
      assert.ok(exchange(s,id,'buy',5))
      assert.ok(exchange(s,id,'sell',5))
      assert.equal(s.bag.coin,initial-5*(quote.buy-quote.sell))
      if (attempt) break
      s.money[id] = 30
      assert.ok(signTrader(s,id))
      assert.ok(rates(s,id).sell > quote.sell)
      const saved = JSON.stringify(s)
      assert.equal(signTrader(s,id),false)
      assert.equal(JSON.stringify(s),saved)
      initMoney(s)
    }
  }
})

test('sealed and lunar cargo use exact material slots and never charge on overflow', () => {
  const s = state()
  s.money.hellfire = 20
  s.money.darkMatter = 1
  assert.ok(orderCrate(s,'hellfire'))
  assert.ok(signTrader(s,'hellfire'))
  assert.ok(orderCrate(s,'hellfire'))
  assert.ok(orderCrate(s,'darkMatter'))
  assert.deepEqual(s.armory.stock,[0,0,2,5,5,7,0,0,2,0,0,2])
  s.armory.stock[4] = 1e9
  s.money.bloom = 1e9
  const before = JSON.stringify(s)
  assert.equal(orderCrate(s,'hellfire'),false)
  assert.equal(exchange(s,'bloom','buy'),false)
  assert.equal(exchange(s,'bloom','sell',-1),false)
  assert.equal(exchange(s,'bloom','sell',1e9),false)
  assert.equal(JSON.stringify(s),before)
})

test('a stale touch handler cannot submit a second order', () => {
  const s = state(), events = []
  const old = globalThis.document
  const nodes = []
  globalThis.document = {createElement() {
    const n = {append(){},prepend(){},getContext:()=>({fillRect(){}})}
    nodes.push(n)
    return n
  }}
  try {
    moneyPanel({s,sound(){},emit:e=>events.push(e)}, {append(){}}, ()=>{})
    const buy = nodes.find(n=>n.textContent==='Buy 5').onclick
    buy()
    buy()
    assert.equal(s.money.bloom,1)
    assert.equal(s.bag.coin,995)
    assert.deepEqual(events,['save','toast'])
  } finally {
    if (old) globalThis.document = old
    else delete globalThis.document
  }
})
