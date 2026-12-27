import {hash} from './world.js'
import {raw,planetIndex} from './harvests.js'
import {cargo} from './cargo.js'
import {fieldMaterials} from './regions.js'
import {rares} from './scarcity.js'
import {plants} from './botany.js'
import {adjustStack,fitsPack,packFull,stacks} from './pack.js'
import {design,slots,gearInfo,gearCount,bonuses,tiers} from './gear.js'
import {goods,localSupply,nearestSite,quoteTrade} from './realms.js'

const departments={
  general:['General store','bag'],
  smith:['Blacksmith','hammer','armor','helmet','shield','pick','axe','legs'],
  weapons:['Weaponsmith','sword','sword','gun','sword','gun'],
  archery:['Archery','bow','crossbow','band','crossbow','boots'],
  magic:['Arcane shop','staff','staff','wand','ring','charm'],
  outfitter:['Outfitter','boots','boots','armor','band','helmet','legs']
}
export const storeName=id=>departments[id][0]
export const storeIcon=id=>departments[id][1]
const planet=s=>s.inside==='moon'?'moon':planetIndex(s)
const day=s=>Math.floor(s.minutes/1440)
const lot=s=>hash(s.seed,planetIndex(s),s.i,s.j,177)
export function storesAt({s,zone}){
  const types=['general'],type=zone.type
  if(s.inside==='moon')return [...types,'magic','weapons']
  if(type==='city')return [...types,'smith','weapons',lot(s)%2?'magic':'outfitter']
  if(type==='village')return [...types,'archery',lot(s)%2?'outfitter':'magic']
  if(type==='quays')return [...types,'archery','weapons']
  if(type==='borough'||type==='haven'||type==='fair')return [...types,'smith','magic']
  if(type==='harbor')return [...types,'outfitter']
  if(type==='caravan')return types
  return [...types,['smith','weapons','archery','magic','outfitter'][lot(s)%5]]
}

// The merchant beside each extra stall opens its own shop first. A single
// town counter doubles as the directory for that town's other merchants.
export function stallStore(game,o){
  if(!o||o.caravan||!game.zone.objects.includes(o))return 'general'
  const stalls=game.zone.objects.filter(p=>p.kind==='market'&&!p.gone&&!p.story)
  const near=p=>Math.hypot(p.x-o.x,p.y-o.y)
  const best=stalls.reduce((a,p)=>!a||near(p)<near(a)?p:a,null)
  return storesAt(game)[stalls.indexOf(best)]||'general'
}
export const storePrompt=(game,o)=>o.story&&o.prompt?o.prompt:'Trade · '+storeName(stallStore(game,o))

const value={resin:9,starheart:19,pearl:14,parts:4,hide:3,planks:1,rations:1,ward:4,essence:6,chart:9,pilot:16}
export function appraisal(id){
  if(typeof id!=='string')return 0
  const [kind,n]=id.split(':')
  if(kind==='gear'){
    const index=Number(n)
    if(!Number.isInteger(index)||index<0||index>=gearCount)return 0
    const item=gearInfo(index)
    return item.nightfire?560:[5,14,40,110,345][item.tier]+item.realm*2
  }
  if(kind==='metal')return [2,4,7][n%3]
  if(kind==='fish')return [1,2,4,9][n%4]
  if(kind==='meal')return [2,3,5,10,5][n]
  if(Object.hasOwn(cargo,id))return Math.floor(cargo[id].base*.5)
  if(Object.hasOwn(fieldMaterials,id))return 3
  const key=raw[id]?.base||id
  if(Object.hasOwn(goods,key))return Math.max(1,Math.floor(goods[key]*.32))
  return Object.hasOwn(value,id)?value[id]:1
}
export function category(id){
  if(id.startsWith('gear:'))return 'Gear'
  const key=raw[id]?.base||id
  if(id.startsWith('fish:')||id.startsWith('meal:')||plants[key]||['shroom','rations','potion'].includes(key))return 'Food'
  return 'Goods'
}
export function details(id){
  if(id.startsWith('gear:')){
    const item=gearInfo(Number(id.slice(5)))
    return item.rarity+' · '+item.type+' · Lv. '+item.level+' · '+bonuses(item.bonus)
  }
  if(cargo[id])return 'Cargo from '+cargo[id].origin+'. Check Planet cargo for premium buyers.'
  if(raw[id])return raw[id].source
  if(fieldMaterials[id])return fieldMaterials[id].source
  if(rares[id])return rares[id].source
  if(id.startsWith('metal:'))return 'A forge material for crafting equipment.'
  return category(id)==='Food'?'From your food supplies.':'From your backpack.'
}

// A design is drawn from the existing catalogue. Never sell the exclusive
// night weapons. A town's finite allotment refreshes at in-game midnight.
function shopKey(s,store){return [planet(s),s.i,s.j,store].join('/')}
export function specialty(game,store){
  const {s}=game
  if(store==='general'||!storesAt(game).includes(store))return []
  const key=shopKey(s,store),ledger=s.shopOrders
  const bought=ledger?.day===day(s)?ledger.sold?.[key]:null
  return departments[store].slice(2).map((slot,i)=>{
    const rng=hash(lot(s),day(s),i,departments[store].length)
    const material=3*s.r+(rng%3)
    const tier=i===0?0:i===1?1:1+(rng>>>4)%2
    const code=design(material,slots.findIndex(o=>o.id===slot),tier,((rng>>>31)*4+i)%8)
    const art='gear:'+code,item=gearInfo(code)
    const supply=tier===0?3:tier===1?2:1
    const used=Number.isSafeInteger(bought?.[code])?Math.max(0,bought[code]):0
    const unit=tiers[tier].coin*2+8+item.realm*5
    return {art,label:item.name,detail:details(art),unit,stock:Math.max(0,supply-used)}
  })
}
const invalid=error=>({max:0,total:0,unit:0,error})
export function quoteSpecial(game,store,id,count=1){
  const {s}=game
  const offer=specialty(game,store).find(item=>item.art===id)
  if(!offer||!Number.isSafeInteger(count)||count<1||count>1e9)return invalid('Invalid order.')
  if(!nearestSite(s).health)return invalid('Market closed.')
  const {stock,unit}=offer,total=unit*count
  const fits=fitsPack(s,{[id]:1})
  const max=fits?Math.min(stock,Math.floor(s.bag.coin/unit)):0
  const error=count>stock?'Restocks at midnight.':!fits?packFull:count>max?'Not enough crowns.':''
  return {max,total,unit,error}
}
export function buySpecial(game,store,id,count,expected){
  const {s}=game,q=quoteSpecial(game,store,id,count)
  if(q.error)return q.error
  if(q.total!==expected)return 'Offer changed. Review your order.'
  if(!adjustStack(s,id,count))return packFull
  s.bag.coin-=q.total
  if(s.shopOrders?.day!==day(s))s.shopOrders={day:day(s)}
  const key=shopKey(s,store),code=id.slice(5)
  const sold=s.shopOrders.sold={...s.shopOrders.sold}
  const shop=sold[key]={...sold[key]}
  shop[code]=(Number.isSafeInteger(shop[code])?Math.max(0,shop[code]):0)+count
  game.train('diplomacy',2*count)
  game.sound('loot');game.emit('save')
  return ''
}

// The town pays its normal demand curve until its storehouse fills. Excess
// units go to the general dealer for one crown, without overfilling stock.
export function quoteSale(s,id,count=1){
  if(!Number.isSafeInteger(count)||count<1||count>1e9)return invalid('Invalid quantity.')
  const held=stacks(s).find(entry=>entry.id===id)?.count
  if(!held)return invalid('No spare copies in your pack.')
  const site=nearestSite(s)
  if(!site.health)return invalid('Market closed.')
  const staple=Object.keys(goods).find(key=>localSupply(s,key)===id)
  const room=staple?96-site.stock[staple]:0
  const spare=1e9-s.bag.coin
  let unit=appraisal(id),max=Math.min(held,Math.floor(spare/unit)),total=count*unit
  if(staple){
    if(room>0){
      const first=quoteTrade(s,id,false)
      unit=first.total
      max=first.max
      if(max===room)max+=Math.min(held-room,spare-quoteTrade(s,id,false,room).total)
      total=quoteTrade(s,id,false,Math.min(count,room)).total+Math.max(0,count-room)
    }else{
      unit=1;max=Math.min(held,spare);total=count
    }
  }
  const error=count>held?'Not enough items.':count>max?'Purse full.':''
  return {max,total,unit,error,staple,restock:Math.min(room,count)}
}
export function sellStack(game,id,count,expected){
  const {s}=game,q=quoteSale(s,id,count)
  if(q.error)return q.error
  if(q.total!==expected)return 'Offer changed. Review your order.'
  if(!adjustStack(s,id,-count))return 'Not enough items.'
  if(q.staple)nearestSite(s).stock[q.staple]+=q.restock
  s.bag.coin+=q.total
  game.train('diplomacy',2*Math.min(count,10))
  game.sound('loot');game.emit('save')
  return ''
}
