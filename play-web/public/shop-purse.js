import {hash} from './world.js'
import {planetIndex} from './harvests.js'

export const shopDay=s=>Math.floor(s.minutes/1440)
export const shopKey=(s,store='general')=>[s.inside==='moon'?'moon':planetIndex(s),s.i,s.j,store].join('/')
export const shortPurse='Merchant short of crowns. Try a smaller stack or return at midnight.'

// Quotes must leave saves untouched. Until the first transaction each day,
// population and market health determine the shop's opening float.
export function purseBalance(s,store,site){
  const day=shopDay(s),ledger=s.shopOrders
  const saved=ledger?.day===day?ledger.funds?.[shopKey(s,store)]:undefined
  if(Number.isSafeInteger(saved)&&saved>=0)return saved
  const variation=hash(s.seed,planetIndex(s),s.i,s.j,day,store.charCodeAt(0))%101
  const base=store==='general'?145:415
  return Math.floor((base+site.pop+variation)*(.4+site.health/150))
}

// Stock and crowns share the same local midnight. Purchases replenish only
// the merchant who was actually paid. Planet cargo has its own quotas.
export function payShop(s,store,site,amount){
  const balance=purseBalance(s,store,site)
  if(s.shopOrders?.day!==shopDay(s))s.shopOrders={day:shopDay(s)}
  const ledger=s.shopOrders
  ledger.funds={...ledger.funds,[shopKey(s,store)]:balance+amount}
}
