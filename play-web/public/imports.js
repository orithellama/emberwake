import {cargo,localCargo} from './cargo.js'
import {nearestSite} from './realms.js'
import {fitsPack,packFull} from './pack.js'

// Key routes by the export at each end. Every world has one specialty
// buyer and one import in high demand, independent of randomized names.
const buyers={
  sunamber:'slaglace',slaglace:'reefpearl',reefpearl:'skythread',skythread:'eclipsestone',eclipsestone:'sunamber',
  rimefiber:'bellbrass',bellbrass:'chimebark',chimebark:'abysspearl',abysspearl:'violetopal',violetopal:'saffronsilk',saffronsilk:'rimefiber',
  warmica:'fenopal',fenopal:'floatore',floatore:'rainresin',rainresin:'ghostwax',ghostwax:'hushwood',hushwood:'redsteel',
  redsteel:'sunsulfur',sunsulfur:'phasewire',phasewire:'warmica'
}
const capacity=1e9
const day=s=>Math.floor(s.minutes/1440)
const used=(n,limit)=>Number.isSafeInteger(n)?Math.min(limit,Math.max(0,n)):0
const invalid={max:0,total:0,unit:0,stock:0,error:'Invalid order.'}
export const bestBuyer=id=>({buyer:cargo[buyers[id]].origin,peak:Math.ceil(cargo[id].base*1.8)})

function daily(s,home){
  return s.freight?.day===day(s)?s.freight.markets?.[home.id]:null
}
function demandLeft(market,id,local,premium){
  const limit=local?4:premium?5:3
  const left=limit-used(market?.sold?.[id],limit)
  return local?left:Math.min(left,8-used(market?.imports,8))
}
// The chart can read standing orders without visiting a merchant or
// changing the active world. A sale still needs an open local market.
export function cargoRoute(s,body){
  const home=localCargo(body.kind==='planet'?{frontier:body.index}:{r:body.index})
  const id=Object.keys(buyers).find(key=>buyers[key]===home.id)
  const demand=demandLeft(daily(s,home),id,false,true)
  return {home,item:cargo[id],price:bestBuyer(id).peak,demand,carried:Math.min(demand,s.bag[id]||0)}
}

export function quoteCargo(s,id,buy,count=1){
  if(typeof id!=='string'||!Object.hasOwn(cargo,id)||typeof buy!=='boolean')return invalid
  const home=localCargo(s)
  if(!home||s.inside==='moon'||!nearestSite(s).health)return {...invalid,error:'Market closed.'}
  const item=cargo[id],local=item===home,buyer=cargo[buyers[id]]
  const premium=buyer===home
  // Source stock only falls as goods are bought. Selling back to another
  // stall cannot restock a world or reopen its daily import orders.
  const market=daily(s,home)
  const stock=local?4-used(market?.bought,4):0
  const demand=demandLeft(market,id,local,premium)
  const {peak}=bestBuyer(id)
  const unit=buy?item.base:local?Math.floor(item.base*.6):premium?peak:Math.ceil(item.base*1.3)
  const {coin}=s.bag,owned=s.bag[id]??0
  if(![coin,owned].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=capacity))return invalid
  const fits=!buy||!local||fitsPack(s,{[id]:1})
  const max=buy?fits?Math.min(stock,capacity-owned,Math.floor(coin/unit)):0:
    Math.min(demand,owned,Math.floor((capacity-coin)/unit))
  const valid=Number.isSafeInteger(count)&&count>0&&count<=capacity
  const total=valid?count*unit:0
  let error=''
  if(!valid)error='Invalid quantity.'
  else if(buy&&!local)error='Buy only on '+item.origin+'.'
  else if(buy&&count>stock)error=stock?'Only '+stock+' left.':'Sold out until tomorrow.'
  else if(!fits)error=packFull
  else if(!buy&&count>demand)error=demand?'Only '+demand+' wanted.':'Orders filled until tomorrow.'
  else if(count>max&&buy)error=coin<total?'Not enough crowns.':'Backpack full.'
  else if(count>max)error=owned<count?'Not enough cargo.':'Purse full.'
  return {max,total,unit,error,stock,local,origin:item.origin,demand,premium,peak,buyer:buyer.origin}
}

export function tradeCargo(game,id,buy,count=1,expected){
  const s=game.s,{total,error,local}=quoteCargo(s,id,buy,count)
  if(error)return error
  if(expected!==undefined&&total!==expected)return 'Price changed. Review your order.'
  const today=day(s)
  if(s.freight?.day!==today)s.freight={day:today}
  const key=localCargo(s).id
  const markets=s.freight.markets={...s.freight.markets}
  const market=markets[key]={...markets[key]}
  if(buy)market.bought=used(market.bought,4)+count
  else{
    market.sold={...market.sold,[id]:used(market.sold?.[id],5)+count}
    if(!local)market.imports=used(market.imports,8)+count
  }
  s.bag.coin+=buy?-total:total
  s.bag[id]=(s.bag[id]??0)+(buy?count:-count)
  game.train('diplomacy',2*count)
  game.sound('loot')
  game.emit('save')
  return ''
}
